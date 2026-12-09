// The realtime gateway: accepts WebSocket connections on /rt, on the same port as the
// HTTP API, and routes each incoming message to the feature that handles its `type`.
//
// How a WebSocket starts: the browser sends a normal HTTP request with the header
// "Upgrade: websocket". Node's HTTP server (the one Fastify runs on) emits an "upgrade"
// event for it instead of a normal request. We catch that event and hand the socket to
// the `ws` library, which finishes the handshake. From then on it is a two-way pipe of
// messages, no longer HTTP.
//
// Who is connecting: that first HTTP request carries the browser's cookies, including the
// session cookie set at login. Before handing the socket to `ws` we check it:
//   0. Valid session for a user that exists? no -> plain HTTP 401, socket closed.
// A refused client never gets a WebSocket, so it can't send a single message. An accepted
// one gets a Connection with its `user` attached, which every handler receives.
//
// Every message goes through the same checks, in this order, before any feature code runs:
//   1. Is it text JSON?                       no -> rt:error bad_json
//   2. Is it an object with a string `type`?  no -> rt:error invalid_message
//   3. Does an enabled feature handle `type`? no -> rt:error unknown_type
//   4. Does it match that handler's schema?   no -> rt:error invalid_message
// Only then is the handler called. A rejected message is answered and logged; the socket
// stays open.
//
// When the socket closes, the connection is taken out of its Room (core/room.ts).
//
// Heartbeat: a closed tab tells us it is leaving (TCP close), but a laptop that goes to sleep
// or loses Wi-Fi tells us nothing: the socket just goes quiet, and without a check it would
// stay in its Room for minutes, a frozen "ghost" avatar for everyone else. So every
// RT_HEARTBEAT_SECONDS we send each socket a WebSocket "ping" frame. Browsers answer it with
// a "pong" by themselves (page code never sees either). A socket that hasn't answered the
// previous ping by the next round is terminated, which runs the normal close cleanup.
import { randomUUID } from "node:crypto";
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import type { FastifyBaseLogger, FastifyInstance } from "fastify";
import { WebSocketServer, type WebSocket } from "ws";
import { AvatarAppearance, defaultAppearance, MessageEnvelope, type RtError } from "@aurahouse/protocol";
import { SESSION_COOKIE } from "./auth";
import type { FeatureContext, RealtimeHandler, ServerFeature } from "./feature";

// The logged-in user behind a connection, checked once at the handshake.
// `displayName` and `appearance` are loaded once here, so features can tell others how this
// user looks without asking the database again. They are the only fields that may change
// while connected: the avatar feature updates them right after saving a new look in
// Postgres (PUT /api/avatar), so whoever joins later sees the new look too.
export type ConnectedUser = {
  readonly id: string;
  displayName: string;
  appearance: AvatarAppearance;
};

// What a feature sees of one connected client. Features never touch the `ws` socket
// directly, so the transport can change later without changing them.
export type Connection = {
  // Random id, used in logs (and later as the key in a Room). One user can have several
  // connections (two tabs), so this is not the user id.
  readonly id: string;
  // Who is on the other end. Always set: unauthenticated sockets are refused earlier.
  readonly user: ConnectedUser;
  // Logger that adds the connection id and user id to every line. Use it for anything
  // about this connection, so its log lines can be found together.
  readonly log: FastifyBaseLogger;
  // Send one message to this client. It is turned into JSON here.
  send<M extends { type: string }>(msg: M): void;
  // Close the connection, telling the client why with a close code (e.g. RT_CLOSE_REPLACED)
  // and a short reason. The usual cleanup (leaving the Room) follows when it has closed.
  close(code: number, reason: string): void;
};

const PATH = "/rt";

export function attachRealtime(app: FastifyInstance, ctx: FeatureContext, features: ServerFeature[]) {
  const handlers = collectHandlers(features);

  // noServer: ws does not open its own port; we pass it sockets from Fastify's server.
  // maxPayload: bigger messages are refused and that socket is closed (code 1009).
  const wss = new WebSocketServer({ noServer: true, maxPayload: ctx.config.RT_MAX_MESSAGE_BYTES });

  // Heartbeat bookkeeping: every open socket -> did it answer our last ping? (+ its logger)
  const heartbeats = new Map<WebSocket, { answered: boolean; log: FastifyBaseLogger }>();
  const heartbeatTimer = setInterval(() => {
    for (const [ws, beat] of heartbeats) {
      if (!beat.answered) {
        // terminate() cuts the connection at once (close() would wait for a goodbye that a
        // dead link never sends). The "close" handler below then leaves the Room as usual.
        beat.log.info("realtime: no pong, terminating");
        ws.terminate();
        continue;
      }
      beat.answered = false;
      if (ws.readyState === ws.OPEN) ws.ping();
    }
  }, ctx.config.RT_HEARTBEAT_SECONDS * 1000);

  app.server.on("upgrade", async (req, socket, head) => {
    // req.url may carry a query string ("/rt?x=1"); compare only the path.
    const { pathname } = new URL(req.url ?? "/", "http://localhost");
    if (pathname !== PATH) {
      socket.destroy();
      return;
    }

    // The check below waits for the database. If the client hangs up meanwhile, the raw
    // socket emits "error"; without a listener Node would crash the whole server.
    socket.on("error", (err) => app.log.debug({ err }, "realtime: socket error during handshake"));

    let user: ConnectedUser | null;
    try {
      user = await authenticate(req);
    } catch (err) {
      app.log.error({ err }, "realtime: refused (could not check the session)");
      refuse(socket, 503, "Service Unavailable");
      return;
    }
    if (!user) {
      // Never log the cookie or token, only the fact.
      app.log.info("realtime: refused (not logged in)");
      refuse(socket, 401, "Unauthorized");
      return;
    }
    // The client may have given up while we were checking.
    if (socket.destroyed) return;

    wss.handleUpgrade(req, socket, head, (ws) => onConnection(ws, user));
  });

  // Who is this request from? Reads the session cookie from the raw Cookie header (there is
  // no Fastify request here, so request.cookies doesn't exist) and checks it the same way
  // GET /api/auth/me does. Returns null when not logged in.
  async function authenticate(req: IncomingMessage): Promise<ConnectedUser | null> {
    // parseCookie comes from @fastify/cookie, registered in http.ts.
    const token = app.parseCookie(req.headers.cookie ?? "")[SESSION_COOKIE];
    const userId = await ctx.sessions.verifySession(token);
    if (!userId) return null;
    // A valid token for a user that no longer exists counts as logged out.
    const row = await ctx.db.user.findUnique({
      where: { id: userId },
      select: { id: true, displayName: true, avatar: { select: { appearance: true } } },
    });
    if (!row) return null;
    // The appearance is JSON in the database, so check its shape. A user without an avatar
    // row gets a default one (the same rule GET /api/auth/me uses).
    const appearance = row.avatar ? AvatarAppearance.parse(row.avatar.appearance) : defaultAppearance();
    return { id: row.id, displayName: row.displayName, appearance };
  }

  function onConnection(ws: WebSocket, user: ConnectedUser) {
    const id = randomUUID();
    // A logger that adds the connection id and user id to every line it writes.
    const log = app.log.child({ conn: id, user: user.id });
    const conn: Connection = {
      id,
      user,
      log,
      send(msg) {
        // Only send while the socket is open; sending to a closing socket throws.
        if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
      },
      close(code, reason) {
        log.info({ code, reason }, "realtime: closing");
        ws.close(code, reason);
      },
    };
    log.info("realtime: connected");

    // Join the heartbeat. A new socket counts as answered, so the first round only pings it.
    const beat = { answered: true, log };
    heartbeats.set(ws, beat);
    ws.on("pong", () => {
      beat.answered = true;
    });

    const reject = (code: RtError["code"], message: string) => {
      log.warn({ code }, `realtime: rejected message: ${message}`);
      conn.send({ type: "rt:error", code, message } satisfies RtError);
    };

    ws.on("message", async (data, isBinary) => {
      // Closing (we called close()): ignore anything the client still sends. A tab that was
      // just replaced must not be able to act any more, e.g. join again and kick the new tab.
      if (ws.readyState !== ws.OPEN) return;
      // 1. Text JSON?
      if (isBinary) return reject("bad_json", "binary frames are not supported");
      let raw: unknown;
      try {
        raw = JSON.parse(data.toString());
      } catch {
        return reject("bad_json", "message is not valid JSON");
      }

      // 2. An object with a `type`?
      const envelope = MessageEnvelope.safeParse(raw);
      if (!envelope.success) return reject("invalid_message", "message must be an object with a string `type`");
      const { type } = envelope.data;

      // 3. Does anyone handle it?
      const handler = handlers.get(type);
      if (!handler) return reject("unknown_type", `unknown message type "${type}"`);

      // 4. Does it match the schema?
      const parsed = handler.schema.safeParse(raw);
      if (!parsed.success) {
        const issues = parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "(message)"}: ${issue.message}`)
          .join("; ");
        return reject("invalid_message", `${type}: ${issues}`);
      }

      log.debug({ type }, "realtime: message");
      try {
        await handler.handle(parsed.data, conn, ctx);
      } catch (err) {
        // A bug in a handler must not crash the server or leak details to the client.
        log.error({ err, type }, "realtime: handler failed");
        conn.send({ type: "rt:error", code: "internal", message: "internal error" } satisfies RtError);
      }
    });

    // Socket-level errors (e.g. a message over maxPayload). ws closes the socket itself;
    // without this listener Node would treat the error as unhandled and crash.
    ws.on("error", (err) => log.warn({ err }, "realtime: socket error"));
    ws.on("close", (code) => {
      log.info({ code }, "realtime: disconnected");
      heartbeats.delete(ws);
      // A closed connection is gone from its Room too, so the others hear that it left.
      // This runs outside any message handler, so a failing room:leave hook is caught here.
      try {
        ctx.rooms.leaveAll(conn);
      } catch (err) {
        log.error({ err }, "realtime: leaving the room failed");
      }
    });
  }

  // On shutdown (app.close() in index.ts), close every open socket too. Upgraded sockets
  // no longer belong to the HTTP server, so it would not close them by itself.
  app.addHook("onClose", async () => {
    clearInterval(heartbeatTimer);
    for (const client of wss.clients) client.terminate();
    wss.close();
  });

  app.log.info(`realtime: listening on ${PATH}, message types: ${[...handlers.keys()].join(", ") || "(none)"}`);
}

// Answer a handshake with a plain HTTP error and close the socket. The upgrade request
// has no Fastify reply object, so we write the raw HTTP response text ourselves. Browsers
// don't show this status to page code (the WebSocket just closes), but curl and DevTools do.
function refuse(socket: Duplex, status: number, reason: string) {
  if (socket.destroyed) return;
  socket.end(`HTTP/1.1 ${status} ${reason}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
}

// Build one lookup table, message type -> handler, from every enabled feature.
// Mistakes here are programming errors, so they stop the server at startup.
function collectHandlers(features: ServerFeature[]) {
  const handlers = new Map<string, RealtimeHandler>();
  for (const feature of features) {
    for (const [type, handler] of Object.entries(feature.realtime ?? {})) {
      if (!type.startsWith(`${feature.name}:`)) {
        throw new Error(`feature "${feature.name}": message type "${type}" must start with "${feature.name}:"`);
      }
      if (handlers.has(type)) {
        throw new Error(`message type "${type}" is registered twice`);
      }
      handlers.set(type, handler);
    }
  }
  return handlers;
}
