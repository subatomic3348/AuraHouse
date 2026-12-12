// Renders the app shell around the features it is given: one full-page 3D canvas with
// every feature's SceneLayer inside it, and a HUD overlay with every HudLayer on top.
// It also opens the realtime connection, which delivers messages to the features.
import { useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import type { ClientFeature } from "./feature";
import { Lights, PALETTE } from "./look";
import { IS_PHONE } from "./device";
import { connectNet } from "./net";
import { ReplacedNotice } from "./ReplacedNotice";
import { UserBar } from "./UserBar";

// Phones often have 3 screen pixels per CSS pixel. Drawing all of them costs 4× the work of
// 1.5 for a picture that looks almost the same, so we cap it (docs/art-style.md, "Phone
// performance budget").
const MAX_PIXEL_RATIO = IS_PHONE ? 1.5 : 2;

export function FeatureHost({ features }: { features: ClientFeature[] }) {
  // Connect to /rt when the app appears; connectNet returns the cleanup that disconnects.
  useEffect(() => connectNet(features), [features]);

  return (
    <>
      <div style={{ position: "fixed", inset: 0 }}>
        {/* Canvas creates the scene, a camera, the WebGL renderer and the render loop.
            The camera's lens and position are set by the movement feature (follow camera).
            `flat` turns off the film-style colour filter (tone mapping) R3F adds by default,
            so palette colours show as they are.
            dpr = "device pixel ratio", screen pixels per CSS pixel. [1, max] uses the
            screen's own ratio, but never more than max (see MAX_PIXEL_RATIO). */}
        <Canvas flat dpr={[1, MAX_PIXEL_RATIO]} camera={{ position: [6, 5, 8] }}>
          <color attach="background" args={[PALETTE.sky]} />
          {/* The "stage" every feature shares (sun + sky fill, see core/look/Lights.tsx),
              so a feature can be removed without the scene going dark. */}
          <Lights />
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
