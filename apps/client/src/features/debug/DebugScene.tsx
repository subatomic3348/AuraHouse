// Debug SceneLayer: the Phase 0 test scene that proves the 3D stack works. A grid floor,
// a few toon-shaded test blocks and an FPS counter. (Lights are in core's Canvas; the
// camera is driven by the movement feature.)
// It renders inside core's <Canvas>, so every JSX tag here becomes a three.js object.
import { Grid, Stats } from "@react-three/drei";
import { Outline, PALETTE, toonMaterial, type PaletteColor } from "../../core/look";

// One test block: a 1×1×1 box. A box's origin is its centre, so y = 0.5 puts it on the floor.
function Block({ position, color }: { position: [number, number, number]; color: PaletteColor }) {
  return (
    // Geometry = the shape; material = how its surface reacts to light (the shared toon one).
    <mesh position={position} material={toonMaterial(color)}>
      <boxGeometry args={[1, 1, 1]} />
      <Outline />
    </mesh>
  );
}

export function DebugScene() {
  return (
    <>
      {/* Floor grid: one cell = the 1 m build grid; a thicker line every 16 m. */}
      <Grid
        infiniteGrid
        cellSize={1}
        sectionSize={16}
        cellColor={PALETTE.grassShade}
        sectionColor={PALETTE.soil}
        fadeDistance={60}
      />

      <Block position={[0, 0.5, 0]} color={PALETTE.roofRed} />
      <Block position={[2, 0.5, -1]} color={PALETTE.water} />
      <Block position={[2, 1.5, -1]} color={PALETTE.pathSand} />
      <Block position={[0, 0.5, -1]} color={PALETTE.wood} />

      {/* FPS panel in the top-left corner (click it to switch to ms / MB). */}
      <Stats />
    </>
  );
}
