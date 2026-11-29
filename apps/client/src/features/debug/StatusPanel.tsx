// Debug HudLayer: shows whether the server answers /api/debug/health and whether it can
// reach the database, re-checking every 5 seconds.
import { useEffect, useState } from "react";
import { getHealth, type HealthResponse } from "./api";

const CHECK_EVERY_MS = 5000;

type Status =
  | { kind: "checking" }
  | { kind: "ok"; db: HealthResponse["db"]; checkedAt: Date }
  | { kind: "down"; error: string; checkedAt: Date };

export function StatusPanel() {
  const [status, setStatus] = useState<Status>({ kind: "checking" });

  useEffect(() => {
    // Ignore results that arrive after the component is gone (e.g. StrictMode's
    // double mount in development, or navigating away later).
    let active = true;

    async function check() {
      try {
        const health = await getHealth();
        if (!active) return;
        // The server answered, so it is up; whether the database is fine is in health.db.
        setStatus({ kind: "ok", db: health.db, checkedAt: new Date() });
      } catch (err) {
        if (!active) return;
        const error = err instanceof Error ? err.message : String(err);
        setStatus({ kind: "down", error, checkedAt: new Date() });
      }
    }

    void check();
    const timer = setInterval(check, CHECK_EVERY_MS);
    // Cleanup: runs when the component unmounts. Stops the timer.
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const dbOk = status.kind === "ok" && status.db.ok;
  // Green = server and database fine, amber = server up but database not, red = server down.
  const color =
    status.kind === "ok"
      ? dbOk
        ? "#1a7f37"
        : "#bf8700"
      : status.kind === "down"
        ? "#cf222e"
        : "#6e7781";
  const text =
    status.kind === "ok"
      ? "Server OK"
      : status.kind === "down"
        ? `Server unreachable: ${status.error}`
        : "Checking…";

  return (
    <section
      style={{
        border: `2px solid ${color}`,
        borderRadius: 8,
        padding: 12,
        maxWidth: 360,
        background: "white",
      }}
    >
      <strong style={{ color }}>● {text}</strong>
      {status.kind === "ok" && (
        <div style={{ marginTop: 4 }}>
          {status.db.ok
            ? `Database OK · ${status.db.users} ${status.db.users === 1 ? "user" : "users"}`
            : `Database unreachable: ${status.db.error}`}
        </div>
      )}
      {status.kind !== "checking" && (
        <div style={{ fontSize: 12, color: "#6e7781", marginTop: 4 }}>
          Last checked {status.checkedAt.toLocaleTimeString()}
        </div>
      )}
    </section>
  );
}
