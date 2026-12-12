// World feature: what a Space looks like. For now, every Space is the starter plaza.
// Only looks: it sends and receives no messages.
import type { ClientFeature } from "../../core/feature";
import { WorldScene } from "./WorldScene";

export const world: ClientFeature = {
  name: "world",
  SceneLayer: WorldScene,
};
