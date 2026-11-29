// Debug feature: Phase 0 checks that the stack works. A test scene in 3D and a
// server/database status panel in the HUD.
import type { ClientFeature } from "../../core/feature";
import { DebugScene } from "./DebugScene";
import { StatusPanel } from "./StatusPanel";

export const debug: ClientFeature = {
  name: "debug",
  SceneLayer: DebugScene,
  HudLayer: StatusPanel,
};
