// Phase 0 test scene: proves the 3D stack works. A full-page canvas with a grid floor,
// three voxel-style blocks, lights, a mouse-controlled camera and an FPS counter.
// Every JSX tag inside <Canvas> becomes a three.js object in the scene graph.
import { Canvas } from "@react-three/fiber";
import { Grid, OrbitControls, Stats } from "@react-three/drei";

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

export function TestScene() {
  return (
    <div style={{ position: "fixed", inset: 0 }}>
      {/* Canvas creates the scene, a camera, the WebGL renderer and the render loop. */}
      <Canvas camera={{ position: [6, 5, 8], fov: 50 }}>
        <color attach="background" args={["#1e2230"]} />

        {/* Ambient light: soft, from everywhere, so faces turned away aren't pitch black. */}
        <ambientLight intensity={0.4} />
        {/* Directional light: parallel rays like the sun; gives each face its own brightness. */}
        <directionalLight position={[5, 10, 4]} intensity={1.5} />

        {/* Floor: one cell = one voxel; a thicker line every 16 cells = one chunk. */}
        <Grid
          infiniteGrid
          cellSize={1}
          sectionSize={16}
          cellColor="#3a4157"
          sectionColor="#6b7aa6"
          fadeDistance={60}
        />

        <Block position={[0, 0.5, 0]} color="#e07a5f" />
        <Block position={[2, 0.5, -1]} color="#81b29a" />
        <Block position={[2, 1.5, -1]} color="#f2cc8f" />
         <Block position={[0, 0.5, -1]} color="#0cb800" />

        {/* Drag to rotate, scroll to zoom, right-drag to pan. */}
        <OrbitControls makeDefault />
        {/* FPS panel in the top-left corner (click it to switch to ms / MB). */}
        <Stats />
      </Canvas>
    </div>
  );
}
