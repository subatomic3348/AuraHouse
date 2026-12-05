// Movement feature (server): checks every position a client reports, stores the good ones
// in the Room, and snaps the client back when a move is impossible.
//   movement:update (client)  -> in bounds? within the movement budget?
//                                  yes -> room.setPose(...)
//                                  no  -> movement:correct to that client, pose unchanged
// The numbers (speeds, radius, tolerance) come from @aurahouse/protocol, the same ones the
// client walks with, so an honest client is never corrected.
import {
  MOVE_MAX_BURST_SECONDS,
  MOVE_SPEED_TOLERANCE,
  MovementUpdate,
  RUN_SPEED,
  walkableBounds,
  type MovementCorrect,
  type Pose,
  type Vec3,
} from "@aurahouse/protocol";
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
    }),
  },

  hooks: {
    // A fresh start at the spawn point gets a fresh budget.
    "room:join"(_room, conn) {
      budgets.set(conn.id, fullBudget());
    },
    "room:leave"(_room, conn) {
      budgets.delete(conn.id);
    },
  },
};
