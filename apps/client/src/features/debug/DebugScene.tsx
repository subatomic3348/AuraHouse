// Debug SceneLayer: the Phase 0 test scene that proves the 3D stack works. A grid floor,
// a few voxel-style blocks and an FPS counter. (Lights are in core's Canvas; the camera is
// driven by the movement feature.)
// It renders inside core's <Canvas>, so every JSX tag here becomes a three.js object.
import { Grid, Stats } from "@react-three/drei";

// One voxel: a 1×1×1 box. A box's origin is its centre, so y = 0.5 puts it on the floor.
function Block({ position, color }: { position: [number, number, number]; color: string }) {
  return (
    <mesh position={position}>
      {/* Geometry = the shape; material = how its surface reacts to light. */}
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

export function DebugScene() {
  return (
    <>
      {/* Floor: one cell = one voxel; a thicker line every 16 cells = one chunk. */}
      <Grid infiniteGrid cellSize={1} sectionSize={16} cellColor="#3a4157" sectionColor="#6b7aa6" fadeDistance={60} />

      <Block position={[0, 0.5, 0]} color="#e07a5f" />
      <Block position={[2, 0.5, -1]} color="#81b29a" />
      <Block position={[2, 1.5, -1]} color="#f2cc8f" />
      <Block position={[0, 0.5, -1]} color="#0cb800" />

      {/* FPS panel in the top-left corner (click it to switch to ms / MB). */}
      <Stats />
    </>
  );
}
