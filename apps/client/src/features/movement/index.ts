// Movement feature: your own voxel avatar, WASD + Shift to move, a third-person follow
// camera, and the Space's floor bounds. The scene sends your pose to the server
// (movement:update); onMessage handles the server's answer when it refuses a move.
import { MovementServerMessage } from "@aurahouse/protocol";
import type { ClientFeature } from "../../core/feature";
import { setCorrection } from "./corrections";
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
    }
  },
};
