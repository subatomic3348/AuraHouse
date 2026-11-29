// Debug feature: Phase 0 checks that the stack works. A test scene in 3D, and in the HUD
// a server/database status panel plus a realtime panel with a ping button.
import { DebugPong } from "@aurahouse/protocol";
import type { ClientFeature } from "../../core/feature";
import { DebugHud } from "./DebugHud";
import { DebugScene } from "./DebugScene";
import { useDebugStore } from "./store";

export const debug: ClientFeature = {
  name: "debug",
  SceneLayer: DebugScene,
  HudLayer: DebugHud,

  // Gets every realtime message whose type starts with "debug:".
  onMessage(msg) {
    const pong = DebugPong.safeParse(msg);
    if (!pong.success) {
      console.warn("[debug] unexpected message:", msg);
      return;
    }
    // sentAt is the time we put in the ping, so now - sentAt = the whole round trip.
    useDebugStore.setState({ lastRttMs: Date.now() - pong.data.sentAt, lastPongAt: new Date() });
  },
};
