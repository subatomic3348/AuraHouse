// The shape of a Space as the realtime layer sees it. Not owned by one feature: the Room in
// server core holds one, and presence sends it to a client when it joins, so the client knows
// how big the map is and where to spawn.
import { z } from "zod";

// A point or size in 3D, in meters (1 m = 1 voxel). y is up.
export const Vec3 = z.strictObject({
  x: z.number(),
  y: z.number(),
  z: z.number(),
});
export type Vec3 = z.infer<typeof Vec3>;

export const SpaceInfo = z.strictObject({
  id: z.string(),
  name: z.string(),
  // The Space spans 0..size on each axis.
  size: Vec3,
  // Where a newly joined avatar appears.
  spawn: Vec3,
});
export type SpaceInfo = z.infer<typeof SpaceInfo>;

// Where an avatar is and which way it faces. `position` is its feet; `rotation` is the
// angle around the y axis in radians (0 = facing +z), always between -π and π.
export const Pose = z.strictObject({
  position: Vec3,
  rotation: z.number().min(-Math.PI).max(Math.PI),
});
export type Pose = z.infer<typeof Pose>;
