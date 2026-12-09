// Movement feature: your own voxel avatar, WASD + Shift to move, a third-person follow
// camera, the Space's floor bounds, and everyone else's avatars. The scene sends your pose
// to the server (movement:update); onMessage handles a refused move (movement:correct) and
// the others' poses (movement:snapshot).
import { MovementServerMessage } from "@aurahouse/protocol";
import type { ClientFeature } from "../../core/feature";
import { setCorrection } from "./corrections";
import { applySnapshot } from "./remotes";
import { MovementScene } from "./MovementScene";

export const movement: ClientFeature = {
  name: "movement",
  SceneLayer: MovementScene,

  // Gets every realtime message whose type starts with "movement:".
  onMessage(raw) {
    const parsed = MovementServerMessage.safeParse(raw);
    if (!parsed.success) {
      console.warn("[movement] unexpected message:", raw);
      return;
    }
    const msg = parsed.data;
    switch (msg.type) {
      case "movement:correct":
        console.info(`[movement] server corrected you (${msg.reason})`);
        setCorrection({ position: msg.position, rotation: msg.rotation });
        break;
      case "movement:snapshot":
        // Only the snapshot right after joining has `self`: where the server put us (spawn,
        // or back where we stood before a reconnect). It goes through the same mailbox as a
        // correction, so our avatar starts there on its first frame.
        if (msg.self) setCorrection(msg.self);
        applySnapshot(msg);
        break;
    }
  },
};
