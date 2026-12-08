// Messages and numbers owned by the movement feature. Client and server import the same
// constants and the same bounds helper, so they always agree on what a legal move is.
//
//   movement:update   client -> server  "I am here now" (about 15 times a second, only when moved)
//   movement:correct  server -> client  "no, you are here" (the move was impossible)
//   movement:snapshot server -> client  "here is where the others are now" (every tick)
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

// How far in the past the client draws other avatars, in milliseconds. With snapshots every
// 50 ms (SERVER_TICK_RATE_HZ), 100 ms means there are usually two snapshots around the moment
// being drawn, so the client can slide smoothly between them even if one arrives late.
export const INTERPOLATION_DELAY_MS = 100;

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

// One other player inside a snapshot. `id` is their member (connection) id, the same one
// presence uses. Only where they are: how they look comes from presence (and avatar:update).
export const SnapshotPlayer = Pose.extend({
  id: z.string(),
});
export type SnapshotPlayer = z.infer<typeof SnapshotPlayer>;

// Server -> client, at most once per tick: the other players who moved since the last tick,
// and the ones who left. Players who stood still are not in it. `time` is the server's clock
// (Date.now()) when the tick ran; the client uses it to space the snapshots out evenly.
// Right after you join, you get one with *everyone* else in it, so standing players show up.
export const MovementSnapshot = z.strictObject({
  type: z.literal("movement:snapshot"),
  time: z.number(),
  players: z.array(SnapshotPlayer),
  left: z.array(z.string()),
  // Only in the snapshot you get right after joining: where YOU are. Usually the spawn point;
  // if you were here a moment ago (reconnect, reload, new tab), the server puts you back
  // where you were. The client jumps there before drawing its first frame.
  self: Pose.optional(),
});
export type MovementSnapshot = z.infer<typeof MovementSnapshot>;

// Any movement message the server sends.
export const MovementServerMessage = z.discriminatedUnion("type", [MovementCorrect, MovementSnapshot]);
export type MovementServerMessage = z.infer<typeof MovementServerMessage>;
