// Shows whether the server answers /api/health, re-checking every 5 seconds.
import { useEffect, useState } from "react";
import { getHealth } from "./core/api";

const CHECK_EVERY_MS = 5000;

type Status =
  | { kind: "checking" }
  | { kind: "ok"; checkedAt: Date }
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
        setStatus(
          health.ok
            ? { kind: "ok", checkedAt: new Date() }
            : { kind: "down", error: "server reported not ok", checkedAt: new Date() },
        );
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

  const color = status.kind === "ok" ? "#1a7f37" : status.kind === "down" ? "#cf222e" : "#6e7781";
  const text =
    status.kind === "ok"
      ? "Server OK"
      : status.kind === "down"
        ? `Server unreachable: ${status.error}`
        : "Checking…";

  return (
    <section style={{ border: `2px solid ${color}`, borderRadius: 8, padding: 12, maxWidth: 360 }}>
      <strong style={{ color }}>● {text}</strong>
      {status.kind !== "checking" && (
        <div style={{ fontSize: 12, color: "#6e7781", marginTop: 4 }}>
          Last checked {status.checkedAt.toLocaleTimeString()}
        </div>
      )}
    </section>
  );
}
