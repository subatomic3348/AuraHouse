// Presence feature: who is in the Space with you. The HUD asks to join the Lobby once the
// realtime connection is open; onMessage keeps the member list up to date.
import { PresenceServerMessage, type PresenceMember } from "@aurahouse/protocol";
import type { ClientFeature } from "../../core/feature";
import { removeLooks, resetLooks, setLooks, type MemberLooks } from "../../core/looks";
import { useSpaceStore } from "../../core/space";
import { PresenceHud } from "./PresenceHud";
import { usePresenceStore } from "./store";

// The part of a member that goes into core's looks store (userId picks skin and hair).
function looksOf(m: PresenceMember): MemberLooks {
  return { userId: m.userId, displayName: m.displayName, appearance: m.appearance };
}

export const presence: ClientFeature = {
  name: "presence",
  HudLayer: PresenceHud,

  // Gets every realtime message whose type starts with "presence:".
  onMessage(raw) {
    const parsed = PresenceServerMessage.safeParse(raw);
    if (!parsed.success) {
      console.warn("[presence] unexpected message:", raw);
      return;
    }
    const msg = parsed.data;
    // TypeScript knows the exact shape inside each case, thanks to the union on `type`.
    switch (msg.type) {
      case "presence:state": {
        // The full picture: replace whatever we had.
        const members = Object.fromEntries(msg.members.map((m) => [m.id, m]));
        usePresenceStore.setState({ space: msg.space, selfId: msg.selfId, members });
        // Tell the rest of the app which Space we are in (movement needs its spawn and size)
        // and how everyone looks (movement draws them, with name tags).
        useSpaceStore.setState({ space: msg.space, selfId: msg.selfId });
        resetLooks(Object.fromEntries(msg.members.map((m) => [m.id, looksOf(m)])));
        break;
      }
      case "presence:join":
        // setState with a function: build the new state from the current one. We copy the
        // object instead of changing it, so Zustand sees a new value and re-renders.
        usePresenceStore.setState((s) => ({ members: { ...s.members, [msg.member.id]: msg.member } }));
        setLooks({ [msg.member.id]: looksOf(msg.member) });
        break;
      case "presence:leave":
        usePresenceStore.setState((s) => {
          const members = { ...s.members };
          delete members[msg.memberId];
          return { members };
        });
        removeLooks(msg.memberId);
        break;
    }
  },
};
