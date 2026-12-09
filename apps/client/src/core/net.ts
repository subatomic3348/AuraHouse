// The realtime client: the app's one WebSocket to the server's /rt gateway.
//
// - connectNet(features) opens it, keeps it open (reconnecting by itself when it drops),
//   and hands every incoming message to the feature that owns it.
// - send(msg) sends one message.
// - reconnectNet() connects again after we were replaced by another tab (see below).
// - The connection state goes into useNetStore (core/store.ts) so the HUD can show it.
//
// Login: the server only accepts the socket with a valid session cookie (the browser sends
// it with the handshake by itself). FeatureHost, which calls connectNet, only exists while
// logged in, and logging out unmounts it, which closes the socket. If a connection
// attempt fails, we ask the server whether we are still logged in (revalidateSession);
// if not, the app switches to the login screen and the retries stop.
//
// Message routing: a message's type is "<feature>:<action>", so "debug:pong" goes to the
// client feature named "debug" (its onMessage). "rt:error" is the gateway's own message
// (the server rejected something we sent); core just logs it.
//
// Replaced: only one tab per user may be in a Space. When the same user joins from another
// tab, the server closes this socket with close code RT_CLOSE_REPLACED. Then we do NOT retry
// (the two tabs would keep kicking each other out); the status becomes "replaced" and the
// HUD offers "Use here", which calls reconnectNet().
import { MessageEnvelope, RT_CLOSE_REPLACED } from "@aurahouse/protocol";
import type { ClientFeature } from "./feature";
import { revalidateSession } from "./session";
import { useNetStore } from "./store";

// Reconnect delays: 1 s, 2 s, 4 s, 8 s, then 10 s for every further try. Growing delays
// ("exponential backoff") stop thousands of browsers from hammering a server that is
// restarting.
const FIRST_RETRY_MS = 1000;
const MAX_RETRY_MS = 10_000;

// Same host and port as the page, so in development it goes through Vite's /rt proxy.
// An https page must use wss:// (encrypted), an http page uses ws://.
function rtUrl() {
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${location.host}/rt`;
}

// The socket currently in use (null while disconnected). send() writes to it.
let socket: WebSocket | null = null;

// Starts connecting again, while connectNet is active (set by connectNet, null otherwise).
let resume: (() => void) | null = null;

// Opens the connection and keeps it open. Returns a function that closes it for good.
// FeatureHost calls this in a useEffect and calls the returned function on cleanup.
export function connectNet(features: ClientFeature[]): () => void {
  // Feature name -> its onMessage, for features that have one.
  const handlers = new Map<string, NonNullable<ClientFeature["onMessage"]>>();
  for (const feature of features) {
    if (feature.onMessage) handlers.set(feature.name, feature.onMessage);
  }

  let stopped = false;
  let attempt = 0;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;

  function open() {
    const ws = new WebSocket(rtUrl());
    socket = ws;
    // Did this socket ever connect? If not, the server refused it or is unreachable.
    let opened = false;
    useNetStore.setState({ status: attempt === 0 ? "connecting" : "reconnecting", retryInMs: null });

    ws.onopen = () => {
      opened = true;
      attempt = 0;
      useNetStore.setState({ status: "open", attempt: 0, retryInMs: null });
    };

    ws.onmessage = (event) => receive(event.data, handlers);

    // Fires after any disconnect: server stopped or restarted, network lost, or a failed
    // attempt to connect. (Errors always end in a close too, so we only handle this.)
    ws.onclose = (event) => {
      if (socket === ws) socket = null;
      if (stopped) return; // we closed it on purpose
      if (event.code === RT_CLOSE_REPLACED) {
        // Another tab took our place. Stay disconnected until the user asks.
        attempt = 0;
        useNetStore.setState({ status: "replaced", attempt: 0, retryInMs: null });
        return;
      }
      // Refused (e.g. session expired) and "server down" look the same from here: the
      // browser hides the HTTP status. Ask /me; on 401 we get logged out and stopped.
      if (!opened) void revalidateSession();
      attempt += 1;
      const delay = Math.min(FIRST_RETRY_MS * 2 ** (attempt - 1), MAX_RETRY_MS);
      useNetStore.setState({ status: "reconnecting", attempt, retryInMs: delay });
      retryTimer = setTimeout(open, delay);
    };
  }

  open();
  resume = () => {
    if (stopped || socket) return; // already connected or connecting
    clearTimeout(retryTimer);
    attempt = 0;
    open();
  };

  // Stop for good: no more retries, close the socket. In development React's StrictMode
  // mounts, unmounts and mounts again, so this runs once right away and a second
  // connection replaces the first. The browser may log "closed before the connection is
  // established" for that first one; that's expected.
  return () => {
    stopped = true;
    resume = null;
    clearTimeout(retryTimer);
    socket?.close();
    socket = null;
  };
}

// Connect again after this tab was replaced by another one ("Use here"). The server then
// replaces that other tab instead.
export function reconnectNet() {
  resume?.();
}

// Send one message to the server. Returns false (and sends nothing) when not connected,
// so the caller can tell the user instead of the message silently disappearing.
export function send<M extends { type: string }>(msg: M): boolean {
  if (!socket || socket.readyState !== WebSocket.OPEN) return false;
  socket.send(JSON.stringify(msg));
  return true;
}

// Route one incoming message to the feature that owns its type.
function receive(data: unknown, handlers: Map<string, NonNullable<ClientFeature["onMessage"]>>) {
  if (typeof data !== "string") {
    console.warn("[net] ignored a binary message");
    return;
  }
  let raw: unknown;
  try {
    raw = JSON.parse(data);
  } catch {
    console.warn("[net] ignored a message that is not JSON:", data);
    return;
  }
  const envelope = MessageEnvelope.safeParse(raw);
  if (!envelope.success) {
    console.warn("[net] ignored a message without a type:", raw);
    return;
  }
  const msg = envelope.data;

  if (msg.type === "rt:error") {
    console.warn("[net] the server rejected a message:", msg);
    return;
  }

  const featureName = msg.type.split(":")[0] ?? "";
  const handler = handlers.get(featureName);
  if (!handler) {
    console.info(`[net] no enabled client feature handles "${msg.type}"`);
    return;
  }
  // A bug in one feature's handler must not break the connection for the others.
  try {
    handler(msg);
  } catch (err) {
    console.error(`[net] feature "${featureName}" failed to handle "${msg.type}":`, err);
  }
}
