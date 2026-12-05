// The presence feature's state: which Space we are in, which member is us, and everyone
// inside. onMessage (index.ts) writes it; PresenceHud reads it and clears it when the
// connection drops.
import { create } from "zustand";
import type { PresenceMember, SpaceInfo } from "@aurahouse/protocol";

type PresenceState = {
  // The Space we are in. Null until the server's presence:state arrives.
  space: SpaceInfo | null;
  // Our own member id (our connection id), so the list can mark "(you)".
  selfId: string | null;
  // Everyone in the Space, us included, by member id.
  members: Record<string, PresenceMember>;
};

export const EMPTY_PRESENCE: PresenceState = { space: null, selfId: null, members: {} };

export const usePresenceStore = create<PresenceState>()(() => EMPTY_PRESENCE);
