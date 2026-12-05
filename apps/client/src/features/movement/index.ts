// Movement feature: your own voxel avatar, WASD + Shift to move, a third-person follow
// camera, and the Space's floor bounds. Client-side only for now; Task 6 adds the
// movement:* realtime messages (and onMessage here) to share positions.
import type { ClientFeature } from "../../core/feature";
import { MovementScene } from "./MovementScene";

export const movement: ClientFeature = {
  name: "movement",
  SceneLayer: MovementScene,
};
