// The feature contract on the client: the shape every feature module exports.
// Core only knows this type and how to render a list of features. It never imports a
// feature itself; App.tsx passes in the list from features/index.ts.
import type { ComponentType } from "react";

export type ClientFeature = {
  // Unique name, same as the matching server feature.
  name: string;
  // 3D content, rendered inside the shared <Canvas> (meshes, lights, controls...).
  SceneLayer?: ComponentType;
  // 2D UI, rendered in the HUD overlay on top of the canvas (panels, buttons...).
  HudLayer?: ComponentType;
  // `onMessage` (handle realtime messages) is added with the WebSocket ping task,
  // once there is a net client to deliver them.
};
