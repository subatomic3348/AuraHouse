// Movement feature (server): checks every position a client reports, stores the good ones
// in the Room, snaps the client back when a move is impossible, and every tick tells each
// client where the others are.
//   movement:update (client)  -> in bounds? within the movement budget?
//                                  yes -> room.setPose(...), remember "this one changed"
//                                  no  -> movement:correct to that client, pose unchanged
//   room:join                 -> put a returning user back where they were (see lastPoses),
//                                then movement:snapshot of everyone else + `self`, to them
//   room:tick (every 50 ms)   -> movement:snapshot of who changed / left, to each member
// The numbers (speeds, radius, tolerance) come from @aurahouse/protocol, the same ones the
// client walks with, so an honest client is never corrected.
import {
  MOVE_MAX_BURST_SECONDS,
  MOVE_SPEED_TOLERANCE,
  MovementUpdate,
  RUN_SPEED,
  walkableBounds,
  type MovementCorrect,
  type MovementSnapshot,
  type Pose,
  type SnapshotPlayer,
  type Vec3,
} from "@aurahouse/protocol";
import { config } from "../../core/config";
import { defineHandler, type ServerFeature } from "../../core/feature";
import type { Connection } from "../../core/realtime";
import type { Room } from "../../core/room";

// Fastest legal speed (m/s), and the most movement a client can save up (m).
const MAX_SPEED = RUN_SPEED * MOVE_SPEED_TOLERANCE;
const MAX_BUDGET = MAX_SPEED * MOVE_MAX_BURST_SECONDS;

// The "movement budget" of one connection, like a phone's data allowance: it refills at
// MAX_SPEED meters per second, up to MAX_BUDGET, and every accepted move spends its length.
// Comparing distance / time between two messages would not work: messages sent 66 ms apart
// can arrive 1 ms apart (network jitter) and look impossibly fast. With a budget, bunched
// messages are fine, but nobody can move faster than MAX_SPEED for long.
type Budget = { meters: number; refilledAt: number };

// Connection id -> its budget. Only this feature's bookkeeping, so it lives here, not in the
// Room. Reset when a connection joins a Room, deleted when it leaves.
const budgets = new Map<string, Budget>();

// Where each user last stood, so a reconnect (or reload, or new tab) puts them back there
// instead of at the spawn point. Keyed by USER id: a reconnect is a new connection with a new
// id, but the same user. The server remembers it from moves it accepted, so the client can
// never pick its own restore spot (the server is the authority). `leftAt` is when they left
// (null while inside); after MOVE_RESTORE_SECONDS the entry is forgotten. Memory only: a
// server restart forgets everyone, and they start at the spawn point again.
type LastPose = { spaceId: string; pose: Pose; leftAt: number | null };
const lastPoses = new Map<string, LastPose>();

function isFresh(entry: LastPose, now: number): boolean {
  return entry.leftAt === null || now - entry.leftAt <= config.MOVE_RESTORE_SECONDS * 1000;
}

// What the next tick must send. Both are emptied by the tick of their Room.
//   changed  connection ids whose pose changed (or who just joined: spawn or restored pose)
//   left     Room id -> member ids that left, so clients remove their avatars
const changed = new Set<string>();
const left = new Map<string, string[]>();

// One member as others see them in a snapshot: only where they are. How they look is sent
// by presence (and avatar:update). Never put the whole Connection in a message.
function toPlayer(room: Room, conn: Connection): SnapshotPlayer | null {
  const pose = room.poseOf(conn);
  if (!pose) return null;
  return { id: conn.id, ...pose };
}

function fullBudget(): Budget {
  return { meters: MAX_BUDGET, refilledAt: Date.now() };
}

// Add the meters earned since the last refill, never above MAX_BUDGET.
function refill(budget: Budget) {
  const now = Date.now();
  const seconds = (now - budget.refilledAt) / 1000;
  budget.meters = Math.min(MAX_BUDGET, budget.meters + seconds * MAX_SPEED);
  budget.refilledAt = now;
}

function isInside(p: Vec3, room: Room): boolean {
  const { min, max } = walkableBounds(room.space);
  return p.x >= min.x && p.x <= max.x && p.y >= min.y && p.y <= max.y && p.z >= min.z && p.z <= max.z;
}

function distance(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

// Tell the client its move was refused and where the server thinks it is.
function correct(conn: Connection, pose: Pose, reason: MovementCorrect["reason"]) {
  conn.send({ type: "movement:correct", ...pose, reason } satisfies MovementCorrect);
}

export const movement: ServerFeature = {
  name: "movement",

  realtime: {
    "movement:update": defineHandler(MovementUpdate, (msg, conn, { rooms }) => {
      const room = rooms.roomOf(conn);
      const current = room?.poseOf(conn);
      if (!room || !current) {
        // Normal for a moment after a reconnect, before presence:join has put us back in.
        conn.log.debug("movement: update ignored, not in a Room");
        return;
      }
      const next: Pose = { position: msg.position, rotation: msg.rotation };

      if (!isInside(next.position, room)) {
        conn.log.info({ position: next.position }, "movement: rejected (out_of_bounds)");
        return correct(conn, current, "out_of_bounds");
      }

      let budget = budgets.get(conn.id);
      if (!budget) {
        budget = fullBudget();
        budgets.set(conn.id, budget);
      }
      refill(budget);
      const meters = distance(current.position, next.position);
      if (meters > budget.meters) {
        conn.log.info(
          { meters: Number(meters.toFixed(2)), budget: Number(budget.meters.toFixed(2)) },
          "movement: rejected (too_fast)",
        );
        return correct(conn, current, "too_fast");
      }

      budget.meters -= meters;
      room.setPose(conn, next);
      changed.add(conn.id);
      lastPoses.set(conn.user.id, { spaceId: room.id, pose: next, leftAt: null });
    }),
  },

  hooks: {
    "room:join"(room, conn) {
      // A fresh start gets a fresh budget.
      budgets.set(conn.id, fullBudget());

      // Back soon after leaving this Space? Then stand where you were, not at the spawn point
      // the Room put you. (Still checked against the bounds, in case the Space changed size.)
      const entry = lastPoses.get(conn.user.id);
      if (entry && entry.spaceId === room.id && isFresh(entry, Date.now()) && isInside(entry.pose.position, room)) {
        room.setPose(conn, entry.pose);
        entry.leftAt = null;
        conn.log.info({ position: entry.pose.position }, "movement: restored last pose");
      }

      // The newcomer gets everyone else right away, standing or not, and its own pose.
      const players: SnapshotPlayer[] = [];
      for (const member of room.members()) {
        if (member.id === conn.id) continue;
        const player = toPlayer(room, member);
        if (player) players.push(player);
      }
      conn.send({
        type: "movement:snapshot",
        time: Date.now(),
        players,
        left: [],
        self: room.poseOf(conn),
      } satisfies MovementSnapshot);
      // Everyone else hears about the newcomer on the next tick, already at its restored pose
      // (all of this runs before that tick), so nobody sees it pop up at spawn first.
      changed.add(conn.id);
    },

    "room:leave"(room, conn) {
      budgets.delete(conn.id);
      changed.delete(conn.id);

      // Start this user's restore countdown, and forget anyone whose countdown ran out, so
      // the map doesn't grow forever.
      const now = Date.now();
      const entry = lastPoses.get(conn.user.id);
      if (entry) entry.leftAt = now;
      for (const [userId, e] of lastPoses) {
        if (!isFresh(e, now)) lastPoses.delete(userId);
      }

      // Nobody left to tell? The tick skips empty Rooms, so nothing would ever empty the list.
      if (room.size === 0) {
        left.delete(room.id);
        return;
      }
      const ids = left.get(room.id) ?? [];
      ids.push(conn.id);
      left.set(room.id, ids);
    },

    "room:tick"(room) {
      // 1. Who in this Room changed since the last tick? Take them out of the sets as we go.
      const players: SnapshotPlayer[] = [];
      for (const member of room.members()) {
        if (!changed.delete(member.id)) continue;
        const player = toPlayer(room, member);
        if (player) players.push(player);
      }
      const gone = left.get(room.id) ?? [];
      left.delete(room.id);
      if (players.length === 0 && gone.length === 0) return;

      // 2. Each member gets one message: the changes of everyone except themselves. Nothing
      //    to tell (only they moved)? Then nothing is sent.
      const time = Date.now();
      for (const member of room.members()) {
        const others = players.filter((p) => p.id !== member.id);
        if (others.length === 0 && gone.length === 0) continue;
        member.send({ type: "movement:snapshot", time, players: others, left: gone } satisfies MovementSnapshot);
      }
    },
  },
};
