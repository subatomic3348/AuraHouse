// The realtime gateway: accepts WebSocket connections on /rt, on the same port as the
// HTTP API, and routes each incoming message to the feature that handles its `type`.
//
// How a WebSocket starts: the browser sends a normal HTTP request with the header
// "Upgrade: websocket". Node's HTTP server (the one Fastify runs on) emits an "upgrade"
// event for it instead of a normal request. We catch that event and hand the socket to
// the `ws` library, which finishes the handshake. From then on it is a two-way pipe of
// messages, no longer HTTP.
//
// Every message goes through the same checks, in this order, before any feature code runs:
//   1. Is it text JSON?                       no -> rt:error bad_json
//   2. Is it an object with a string `type`?  no -> rt:error invalid_message
//   3. Does an enabled feature handle `type`? no -> rt:error unknown_type
//   4. Does it match that handler's schema?   no -> rt:error invalid_message
// Only then is the handler called. A rejected message is answered and logged; the socket
// stays open.
import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { WebSocketServer, type WebSocket } from "ws";
import { MessageEnvelope, type RtError } from "@aurahouse/protocol";
import type { FeatureContext, RealtimeHandler, ServerFeature } from "./feature";

// What a feature sees of one connected client. Features never touch the `ws` socket
// directly, so the transport can change later without changing them.
export type Connection = {
  // Random id, used in logs (and later as the key in a Room).
  readonly id: string;
  // Send one message to this client. It is turned into JSON here.
  send<M extends { type: string }>(msg: M): void;
};

const PATH = "/rt";

export function attachRealtime(app: FastifyInstance, ctx: FeatureContext, features: ServerFeature[]) {
  const handlers = collectHandlers(features);

  // noServer: ws does not open its own port; we pass it sockets from Fastify's server.
  // maxPayload: bigger messages are refused and that socket is closed (code 1009).
  const wss = new WebSocketServer({ noServer: true, maxPayload: ctx.config.RT_MAX_MESSAGE_BYTES });

  app.server.on("upgrade", (req, socket, head) => {
    // req.url may carry a query string ("/rt?x=1"); compare only the path.
    const { pathname } = new URL(req.url ?? "/", "http://localhost");
    if (pathname !== PATH) {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => onConnection(ws));
  });

  function onConnection(ws: WebSocket) {
    const conn: Connection = {
      id: randomUUID(),
      send(msg) {
        // Only send while the socket is open; sending to a closing socket throws.
        if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
      },
    };
    // A logger that adds the connection id to every line it writes.
    const log = app.log.child({ conn: conn.id });
    log.info("realtime: connected");

    const reject = (code: RtError["code"], message: string) => {
      log.warn({ code }, `realtime: rejected message: ${message}`);
      conn.send({ type: "rt:error", code, message } satisfies RtError);
    };

    ws.on("message", async (data, isBinary) => {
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
    ws.on("close", (code) => log.info({ code }, "realtime: disconnected"));
  }

  // On shutdown (app.close() in index.ts), close every open socket too. Upgraded sockets
  // no longer belong to the HTTP server, so it would not close them by itself.
  app.addHook("onClose", async () => {
    for (const client of wss.clients) client.terminate();
    wss.close();
  });

  app.log.info(`realtime: listening on ${PATH}, message types: ${[...handlers.keys()].join(", ") || "(none)"}`);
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
