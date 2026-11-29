// The debug feature's own state: the result of the last ping. onMessage (plain code,
// outside React) writes it; RealtimePanel (a component) reads it.
import { create } from "zustand";

type DebugState = {
  // Round-trip time of the last ping in ms: sent -> server -> back. Null before the first.
  lastRttMs: number | null;
  // When that pong arrived, so you can see each click update it.
  lastPongAt: Date | null;
};

export const useDebugStore = create<DebugState>()(() => ({
  lastRttMs: null,
  lastPongAt: null,
}));
