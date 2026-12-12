// Where everything in the plaza goes, worked out from the Space's size. Pure maths, no
// drawing. A Space spans 0..size.x and 0..size.z, in metres.
import type { SpaceInfo } from "@aurahouse/protocol";

// Where one prop stands: x and z on the ground, and its turn around the y axis (radians).
export type Spot = { x: number; z: number; turn: number };

export const PATH_WIDTH = 3;

// Models stand this far in from the edge, about this far apart.
const EDGE_MARGIN = 2;
const EDGE_SPACING = 7;
// Keep models at least this far from the middle of a path, so they don't block it.
const PATH_CLEARANCE = PATH_WIDTH / 2 + 2;

const QUARTER_TURN = Math.PI / 2;

// How wide the sand square in the middle is: a quarter of the Space, 4 to 8 m.
export function squareSize(size: SpaceInfo["size"]): number {
  return Math.min(8, Math.max(4, Math.min(size.x, size.z) / 4));
}

// Spots for the models: a ring just inside the edges, with gaps where the paths come out.
export function edgeSpots(size: SpaceInfo["size"]): Spot[] {
  const spots: Omit<Spot, "turn">[] = [];
  // Along the two sides that run in the x direction, corners included...
  for (const x of spread(size.x)) {
    spots.push({ x, z: EDGE_MARGIN }, { x, z: size.z - EDGE_MARGIN });
  }
  // ...and the two that run in the z direction, without the corners (slice drops the first
  // and last), which are already taken.
  for (const z of spread(size.z).slice(1, -1)) {
    spots.push({ x: EDGE_MARGIN, z }, { x: size.x - EDGE_MARGIN, z });
  }
  return (
    spots
      .filter((s) => Math.abs(s.x - size.x / 2) >= PATH_CLEARANCE && Math.abs(s.z - size.z / 2) >= PATH_CLEARANCE)
      // Turn each one a different quarter, so copies of a model don't all look the same.
      .map((s, i) => ({ ...s, turn: (i % 4) * QUARTER_TURN }))
  );
}

// Evenly spaced positions from margin to length - margin, about EDGE_SPACING apart.
// For a 32 m side: [2, 9, 16, 23, 30].
function spread(length: number): number[] {
  const span = length - 2 * EDGE_MARGIN;
  const gaps = Math.max(1, Math.round(span / EDGE_SPACING));
  return Array.from({ length: gaps + 1 }, (_, i) => EDGE_MARGIN + (span * i) / gaps);
}

// One lamp post in each corner of the sand square.
export function lampSpots(size: SpaceInfo["size"]): Spot[] {
  const offset = squareSize(size) / 2 - 0.5;
  const cx = size.x / 2;
  const cz = size.z / 2;
  return [
    { x: cx - offset, z: cz - offset, turn: 0 },
    { x: cx + offset, z: cz - offset, turn: 0 },
    { x: cx - offset, z: cz + offset, turn: 0 },
    { x: cx + offset, z: cz + offset, turn: 0 },
  ];
}

// Four benches on the grass, in pairs on both sides of the path that runs along z, facing
// each other across it. A bench faces +z; a quarter turn makes it face +x.
export function benchSpots(size: SpaceInfo["size"]): Spot[] {
  const cx = size.x / 2;
  const side = PATH_WIDTH / 2 + 0.6;
  return [size.z / 4, (size.z * 3) / 4].flatMap((z) => [
    { x: cx - side, z, turn: QUARTER_TURN },
    { x: cx + side, z, turn: -QUARTER_TURN },
  ]);
}
