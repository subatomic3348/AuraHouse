// How every member of the current Space looks (display name + avatar appearance), by member
// id, as a small Zustand store.
//
// Several features need this and none of them should own the others' data:
//   - presence writes it: everyone's look when we join, a newcomer's look, and removes
//     whoever leaves (it also clears it when the connection drops);
//   - avatar overwrites one entry when someone changes their look (avatar:update);
//   - movement (avatar colours, name tags) and presence (the names list) read it.
// Like core/space.ts, it lives in core so features can share it without importing each other.
import { create } from "zustand";
import type { AvatarLooks } from "@aurahouse/protocol";

type LooksState = {
  // Member (connection) id -> how they look. We are in here too.
  byMember: Record<string, AvatarLooks>;
};

export const useLooksStore = create<LooksState>()(() => ({ byMember: {} }));

// Shown for a member whose look we don't know (yet): grey body, default head.
export const UNKNOWN_LOOKS: AvatarLooks = {
  displayName: "…",
  appearance: { bodyColor: "#8a8f98", headColor: "#f1c27d" },
};

// Set (or replace) the look of one or more members.
export function setLooks(entries: Record<string, AvatarLooks>) {
  // A new object, not a changed one, so Zustand notices and React re-renders.
  useLooksStore.setState((s) => ({ byMember: { ...s.byMember, ...entries } }));
}

export function removeLooks(memberId: string) {
  useLooksStore.setState((s) => {
    const byMember = { ...s.byMember };
    delete byMember[memberId];
    return { byMember };
  });
}

// Replace everything (e.g. with the full member list when we join), or empty it.
export function resetLooks(entries: Record<string, AvatarLooks> = {}) {
  useLooksStore.setState({ byMember: entries });
}
