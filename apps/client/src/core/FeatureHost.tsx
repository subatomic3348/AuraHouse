// Renders the app shell around the features it is given: one full-page 3D canvas with
// every feature's SceneLayer inside it, and a HUD overlay with every HudLayer on top.
import { Canvas } from "@react-three/fiber";
import type { ClientFeature } from "./feature";

export function FeatureHost({ features }: { features: ClientFeature[] }) {
  return (
    <>
      <div style={{ position: "fixed", inset: 0 }}>
        {/* Canvas creates the scene, a camera, the WebGL renderer and the render loop. */}
        <Canvas camera={{ position: [6, 5, 8], fov: 50 }}>
          <color attach="background" args={["#1e2230"]} />
          {features.map(({ name, SceneLayer }) => SceneLayer && <SceneLayer key={name} />)}
        </Canvas>
      </div>

      {/* pointerEvents "none" lets mouse drags pass through the overlay to the canvas;
          each HUD layer turns them back on so it stays clickable. */}
      <main
        style={{
          position: "fixed",
          top: 16,
          right: 16,
          fontFamily: "system-ui, sans-serif",
          pointerEvents: "none",
        }}
      >
        <h1 style={{ color: "white", margin: "0 0 8px" }}>AuraHouse</h1>
        {features.map(
          ({ name, HudLayer }) =>
            HudLayer && (
              <div key={name} style={{ pointerEvents: "auto" }}>
                <HudLayer />
              </div>
            ),
        )}
      </main>
    </>
  );
}
