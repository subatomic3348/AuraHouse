// The ground of the plaza: a little island of grass with soil sides, and sand paths that
// cross in the middle. The top of the grass is y = 0, where avatars' feet are.
import type { SpaceInfo } from "@aurahouse/protocol";
import { Outline, PALETTE, toonMaterial, type PaletteColor } from "../../core/look";
import { PATH_WIDTH, squareSize } from "./layout";

const GRASS_THICKNESS = 0.4;
const SOIL_THICKNESS = 1.2;
// The sand lies 2 cm above the grass. At exactly the same height the two would flicker
// ("z-fighting": the graphics card can't tell which is in front).
const PATH_HEIGHT = 0.02;

export function Ground({ size }: { size: SpaceInfo["size"] }) {
  const square = squareSize(size);
  return (
    // Move to the middle of the Space: a box is placed by its centre.
    <group position={[size.x / 2, 0, size.z / 2]}>
      <Slab color={PALETTE.grass} size={[size.x, GRASS_THICKNESS, size.z]} top={0} outline />
      <Slab color={PALETTE.soil} size={[size.x, SOIL_THICKNESS, size.z]} top={-GRASS_THICKNESS} outline />

      <Slab color={PALETTE.pathSand} size={[PATH_WIDTH, PATH_HEIGHT, size.z]} top={PATH_HEIGHT} />
      <Slab color={PALETTE.pathSand} size={[size.x, PATH_HEIGHT, PATH_WIDTH]} top={PATH_HEIGHT} />
      <Slab color={PALETTE.pathSand} size={[square, PATH_HEIGHT, square]} top={PATH_HEIGHT} />
    </group>
  );
}

type SlabProps = { color: PaletteColor; size: [number, number, number]; top: number; outline?: boolean };

// A flat box whose upper face is at height `top`.
function Slab({ color, size, top, outline = false }: SlabProps) {
  return (
    <mesh position={[0, top - size[1] / 2, 0]} material={toonMaterial(color)}>
      <boxGeometry args={size} />
      {outline && <Outline thickness={0.06} />}
    </mesh>
  );
}
