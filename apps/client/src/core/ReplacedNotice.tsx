// Shown when this tab was replaced: the same user opened AuraHouse in another tab (or
// device), and only one avatar per user is allowed, so the server closed this connection.
// "Use here" connects again, which moves you back to this tab (the other one gets this
// notice instead). Core, not a feature: it is about the connection itself.
import { reconnectNet } from "./net";
import { useNetStore } from "./store";

export function ReplacedNotice() {
  const status = useNetStore((s) => s.status);
  if (status !== "replaced") return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        display: "grid",
        placeItems: "center",
        background: "rgba(10, 12, 20, 0.7)",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div style={{ background: "white", borderRadius: 8, padding: 24, maxWidth: 360, textAlign: "center" }}>
        <p style={{ margin: "0 0 16px" }}>AuraHouse is open in another tab or window.</p>
        <button type="button" onClick={reconnectNet} style={{ cursor: "pointer", padding: "6px 14px" }}>
          Use here
        </button>
      </div>
    </div>
  );
}
