// "Signed in as <name> · Log out", shown in the HUD while logged in.
import { useState } from "react";
import { logout, useSessionStore } from "./session";

export function UserBar() {
  const me = useSessionStore((s) => s.me);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!me) return null;

  async function onLogout() {
    setBusy(true);
    setError(null);
    try {
      // On success the app is replaced by the login screen, so this bar disappears.
      await logout();
    } catch {
      setError("Log out failed. Try again.");
      setBusy(false);
    }
  }

  return (
    <div style={{ color: "white", marginBottom: 8, fontSize: 14 }}>
      Signed in as <strong>{me.user.displayName}</strong>{" "}
      <button type="button" onClick={onLogout} disabled={busy} style={{ marginLeft: 8, cursor: "pointer" }}>
        {busy ? "Logging out…" : "Log out"}
      </button>
      {error && <div style={{ color: "#ff8182" }}>{error}</div>}
    </div>
  );
}
