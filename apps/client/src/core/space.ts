// Which Space we are in right now, and which member in it is us, as a small Zustand store.
//
// SpaceInfo (name, size, spawn point) is a shared protocol type, not owned by any one
// feature, so it lives in core: the presence feature writes it when the server says we
// joined (and clears it when the connection drops); other features, like movement, only
// read it. That way features share it without importing each other.
import { create } from "zustand";
import type { SpaceInfo } from "@aurahouse/protocol";

type SpaceState = {
  // Null until we have joined a Space.
  space: SpaceInfo | null;
  // Our own member id in that Space (our connection id, as the server calls us in messages
  // like chat:message). Null whenever `space` is null.
  selfId: string | null;
};

export const useSpaceStore = create<SpaceState>()(() => ({ space: null, selfId: null }));
