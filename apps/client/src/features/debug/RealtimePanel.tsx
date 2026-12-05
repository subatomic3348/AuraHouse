// Debug HUD panel for the realtime connection: shows whether the WebSocket is connected,
// and a "Send ping" button that measures the round-trip time to the server.
import type { DebugPing } from "@aurahouse/protocol";
import { send } from "../../core/net";
import { useNetStore } from "../../core/store";
import { useDebugStore } from "./store";

export function RealtimePanel() {
  // Each hook call picks one value; the panel re-renders only when one of these changes.
  const status = useNetStore((s) => s.status);
  const attempt = useNetStore((s) => s.attempt);
  const retryInMs = useNetStore((s) => s.retryInMs);
  const lastRttMs = useDebugStore((s) => s.lastRttMs);
  const lastPongAt = useDebugStore((s) => s.lastPongAt);

  const connected = status === "open";
  const color = connected ? "#1a7f37" : "#bf8700";
  const text =
    status === "open"
      ? "Realtime connected"
      : status === "replaced"
        ? "Realtime closed (open in another tab)"
        : status === "connecting"
          ? "Realtime connecting…"
          : `Realtime reconnecting (attempt ${attempt}${retryInMs ? `, next try in ${retryInMs / 1000} s` : ""})`;

  function ping() {
    // sentAt goes to the server and comes back in the pong; the difference with the time
    // the pong arrives is the round trip. `satisfies` checks the shape against the schema.
    send({ type: "debug:ping", sentAt: Date.now() } satisfies DebugPing);
  }

  return (
    <section
      style={{
        border: `2px solid ${color}`,
        borderRadius: 8,
        padding: 12,
        maxWidth: 360,
        marginTop: 8,
        background: "white",
      }}
    >
      <strong style={{ color }}>● {text}</strong>
      <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 12 }}>
        {/* Disabled while disconnected: a ping could not be sent anyway. */}
        <button type="button" onClick={ping} disabled={!connected}>
          Send ping
        </button>
        <span>{lastRttMs === null ? "No ping yet" : `Round trip: ${lastRttMs} ms`}</span>
      </div>
      {lastPongAt && (
        <div style={{ fontSize: 12, color: "#6e7781", marginTop: 4 }}>Last pong {lastPongAt.toLocaleTimeString()}</div>
      )}
    </section>
  );
}
