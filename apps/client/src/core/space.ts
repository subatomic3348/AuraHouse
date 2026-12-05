// Which Space we are in right now, as a small Zustand store.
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
};

export const useSpaceStore = create<SpaceState>()(() => ({ space: null }));
