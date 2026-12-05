// Messages and numbers owned by the movement feature. Client and server import the same
// constants and the same bounds helper, so they always agree on what a legal move is.
//
//   movement:update   client -> server  "I am here now" (about 15 times a second, only when moved)
//   movement:correct  server -> client  "no, you are here" (the move was impossible)
import { z } from "zod";
import { Pose, Vec3, type SpaceInfo } from "./space";

// How fast an avatar walks, and runs while Shift is held, in meters (= voxels) per second.
export const WALK_SPEED = 4;
export const RUN_SPEED = 7;

// Half the avatar's width, in meters. An avatar's centre must stay at least this far from
// the edge of the Space, so its body never pokes out over the border.
export const AVATAR_RADIUS = 0.4;

// How many movement:update messages the client sends per second, at most.
export const MOVE_SEND_RATE_HZ = 15;

// Server speed check (see the server movement feature's README, "movement budget").
// Allowed speed = RUN_SPEED × this. The 25% extra absorbs timing noise (frame times,
// timers, network), so honest players are never corrected.
export const MOVE_SPEED_TOLERANCE = 1.25;
// The most "unused" movement a player can save up, in seconds of running. Lets bunched-up
// messages through (network jitter) without allowing big jumps.
export const MOVE_MAX_BURST_SECONDS = 0.5;

// The box an avatar's feet may be in, inside a Space. x and z keep AVATAR_RADIUS away from
// the edges; y may be anywhere from the floor (0) to the ceiling (size.y).
export function walkableBounds(space: SpaceInfo): { min: Vec3; max: Vec3 } {
  return {
    min: { x: AVATAR_RADIUS, y: 0, z: AVATAR_RADIUS },
    max: { x: space.size.x - AVATAR_RADIUS, y: space.size.y, z: space.size.z - AVATAR_RADIUS },
  };
}

// Client -> server: my new pose.
export const MovementUpdate = Pose.extend({
  type: z.literal("movement:update"),
});
export type MovementUpdate = z.infer<typeof MovementUpdate>;

// Server -> the one client whose move was rejected: snap back to this pose (the last one
// the server accepted).
//   out_of_bounds  the position was outside walkableBounds
//   too_fast       it moved further than its speed allows
export const MovementCorrect = Pose.extend({
  type: z.literal("movement:correct"),
  reason: z.enum(["out_of_bounds", "too_fast"]),
});
export type MovementCorrect = z.infer<typeof MovementCorrect>;

// Any movement message the server sends. Task 7 adds the snapshot of others here.
export const MovementServerMessage = z.discriminatedUnion("type", [MovementCorrect]);
export type MovementServerMessage = z.infer<typeof MovementServerMessage>;
