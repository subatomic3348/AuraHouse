// The dark cartoon outline (docs/art-style.md, "Outlines"). Put it inside a <mesh>:
//
//   <mesh material={toonMaterial(PALETTE.wood)}>
//     <boxGeometry />
//     <Outline />
//   </mesh>
//
// How it works ("inverted hull"): drei's <Outlines> draws a second copy of the mesh,
// pushed outwards a little and showing only its back faces. Seen from the camera, that
// copy peeks out around the edges of the real mesh as a dark rim.
import { Outlines } from "@react-three/drei";
import { PALETTE } from "./palette";

// `screenspace` is confusingly named in drei: with it, thickness is in the mesh's own units
// (our metres); without it, thickness is in screen pixels and 0.03 would be invisible.
//
// Thickness in metres. The style guide asks for ~3–6% of a small part's size and 1–2% of a
// large one's: 0.03 suits a ~1 m prop; pass a smaller value for big things like floors.
export function Outline({ thickness = 0.03 }: { thickness?: number }) {
  return <Outlines color={PALETTE.outline} thickness={thickness} screenspace />;
}
