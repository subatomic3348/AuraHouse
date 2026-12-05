// HUD panel: "Lobby: 2 here" and the names. It also does the joining: whenever the realtime
// connection becomes open (first connect or a reconnect), it sends presence:join. When the
// connection drops, the server has already taken us out of the Room, so the list is cleared.
import { useEffect } from "react";
import type { PresenceJoinRequest } from "@aurahouse/protocol";
import { send } from "../../core/net";
import { useSpaceStore } from "../../core/space";
import { useNetStore } from "../../core/store";
import { EMPTY_PRESENCE, usePresenceStore } from "./store";

export function PresenceHud() {
  const status = useNetStore((s) => s.status);
  const space = usePresenceStore((s) => s.space);
  const selfId = usePresenceStore((s) => s.selfId);
  const members = usePresenceStore((s) => s.members);

  // Runs on mount and every time `status` changes.
  useEffect(() => {
    if (status === "open") {
      send({ type: "presence:join" } satisfies PresenceJoinRequest);
    } else {
      usePresenceStore.setState(EMPTY_PRESENCE);
      useSpaceStore.setState({ space: null });
    }
  }, [status]);

  const list = Object.values(members).sort((a, b) => a.displayName.localeCompare(b.displayName));

  return (
    <section
      style={{
        border: "2px solid #4f8cff",
        borderRadius: 8,
        padding: 12,
        maxWidth: 360,
        marginTop: 8,
        background: "white",
      }}
    >
      {space ? (
        <>
          <strong>
            {space.name}: {list.length} here
          </strong>
          <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
            {list.map((m) => (
              <li key={m.id}>
                {m.displayName}
                {m.id === selfId && <span style={{ color: "#6e7781" }}> (you)</span>}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <span style={{ color: "#6e7781" }}>Not in a Space yet…</span>
      )}
    </section>
  );
}
