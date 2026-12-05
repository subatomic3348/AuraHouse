// Renders the app shell around the features it is given: one full-page 3D canvas with
// every feature's SceneLayer inside it, and a HUD overlay with every HudLayer on top.
// It also opens the realtime connection, which delivers messages to the features.
import { useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import type { ClientFeature } from "./feature";
import { connectNet } from "./net";
import { ReplacedNotice } from "./ReplacedNotice";
import { UserBar } from "./UserBar";

export function FeatureHost({ features }: { features: ClientFeature[] }) {
  // Connect to /rt when the app appears; connectNet returns the cleanup that disconnects.
  useEffect(() => connectNet(features), [features]);

  return (
    <>
      <div style={{ position: "fixed", inset: 0 }}>
        {/* Canvas creates the scene, a camera, the WebGL renderer and the render loop. */}
        <Canvas camera={{ position: [6, 5, 8], fov: 50 }}>
          <color attach="background" args={["#1e2230"]} />
          {/* The "stage" every feature shares, so a feature can be removed without the
              scene going dark. Ambient light: soft, from everywhere, so faces turned away
              aren't pitch black. Directional light: parallel rays like the sun, so each
              face of a box gets its own brightness (that's what makes voxels readable). */}
          <ambientLight intensity={0.4} />
          <directionalLight position={[5, 10, 4]} intensity={1.5} />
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
        <div style={{ pointerEvents: "auto" }}>
          <UserBar />
        </div>
        {features.map(
          ({ name, HudLayer }) =>
            HudLayer && (
              <div key={name} style={{ pointerEvents: "auto" }}>
                <HudLayer />
              </div>
            ),
        )}
      </main>

      <ReplacedNotice />
    </>
  );
}
