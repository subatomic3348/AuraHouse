// A Room is one live Space held in memory: the connections currently inside that Space.
// Messages for a Space go only to the connections in its Room, which is how (from Phase 2) a
// gated Space stays private. It also holds each member's pose (where they stand, which way
// they face): set to the spawn point on join, changed by the movement feature after it has
// checked a move.
//
// The tick: SERVER_TICK_RATE_HZ times a second (every 50 ms) every Room with people in it
// runs each feature's `hooks["room:tick"]`. Features use it to send out, in one message per
// client, what changed since the last tick (movement sends the poses that moved). Sending on
// a fixed beat, instead of forwarding every update the moment it arrives, keeps the traffic
// steady however many players there are and however often they send.
//
// Nothing here is saved: when the server restarts, every Room starts empty and clients
// join again. The Space itself (name, size, spawn) is in Postgres; the Room only keeps a copy.
//
// Features use Rooms through `ctx.rooms` and the `Room` interface, never the Maps inside, so
// the implementation can change later (e.g. to Colyseus) without touching them.
//
// When someone joins or leaves, every feature's `hooks["room:join"]` / `hooks["room:leave"]`
// runs (see core/feature.ts). That is how presence (and later movement, chat) react to it
// without the Room knowing about them.
import { SERVER_TICK_RATE_HZ, type Pose, type SpaceInfo } from "@aurahouse/protocol";
import type { FastifyBaseLogger } from "fastify";
import type { ServerFeature } from "./feature";
import type { Connection } from "./realtime";

export interface Room {
  // Same id as the Space it holds.
  readonly id: string;
  // The Space's name, size and spawn point, as loaded from the database.
  readonly space: SpaceInfo;
  // How many connections are in the Room right now.
  readonly size: number;
  // Everyone inside right now (a copy: changing it changes nothing).
  members(): Connection[];
  has(conn: Connection): boolean;
  // Put a connection in this Room (leaving any other Room first). Does nothing if it is
  // already inside.
  join(conn: Connection): void;
  // Take a connection out. Does nothing if it is not inside.
  leave(conn: Connection): void;
  // Send one message to everyone in the Room, optionally skipping one connection
  // (usually the one the message is about).
  broadcast<M extends { type: string }>(msg: M, except?: Connection): void;
  // A member's current pose, or undefined if `conn` is not inside. The Room only stores
  // it; checking whether a move is allowed is the movement feature's job.
  poseOf(conn: Connection): Pose | undefined;
  // Replace a member's pose. Does nothing if `conn` is not inside.
  setPose(conn: Connection, pose: Pose): void;
}

// All open Rooms of this server process.
export interface Rooms {
  // The Room for this Space, created (empty) if it isn't open yet.
  open(space: SpaceInfo): Room;
  get(id: string): Room | undefined;
  // The Room a connection is in, if any. A connection is in at most one Room.
  roomOf(conn: Connection): Room | undefined;
  // Take a connection out of whatever Room it is in. Called when its socket closes.
  leaveAll(conn: Connection): void;
  // Every connection of this user that is inside some Room (usually one: one tab per user).
  membersOfUser(userId: string): Connection[];
  // Start the tick (src/index.ts, once the logger exists) and stop it (on shutdown).
  startTicking(log: FastifyBaseLogger): void;
  stopTicking(): void;
}

type RoomEvent = "room:join" | "room:leave";

export function createRooms(features: ServerFeature[]): Rooms {
  // Space id -> Room.
  const rooms = new Map<string, Room>();
  // Connection id -> the Room it is in.
  const roomByConn = new Map<string, Room>();

  // Tell every feature that `conn` joined or left `room`. One broken hook must not stop the
  // others (or leave the member lists half-updated), so each runs on its own; if any threw,
  // the first error is thrown again at the end, and the caller logs it.
  function runHooks(event: RoomEvent, room: Room, conn: Connection) {
    let firstError: unknown = null;
    for (const feature of features) {
      const hook = feature.hooks?.[event];
      if (!hook) continue;
      try {
        hook(room, conn);
      } catch (err) {
        firstError ??= err;
      }
    }
    if (firstError !== null) throw firstError;
  }

  function createRoom(space: SpaceInfo): Room {
    // Connection id -> Connection, for everyone inside.
    const members = new Map<string, Connection>();
    // Connection id -> its pose, for everyone inside.
    const poses = new Map<string, Pose>();

    const room: Room = {
      id: space.id,
      space,
      get size() {
        return members.size;
      },
      members: () => [...members.values()],
      has: (conn) => members.has(conn.id),

      join(conn) {
        if (members.has(conn.id)) return;
        // One Room at a time: leave the old one first (Phase 2 portals will need this).
        roomByConn.get(conn.id)?.leave(conn);
        members.set(conn.id, conn);
        roomByConn.set(conn.id, room);
        // Everyone starts at the spawn point, facing +z. A copy, so changing one pose
        // never changes the Space's spawn.
        poses.set(conn.id, { position: { ...space.spawn }, rotation: 0 });
        conn.log.info({ spaceId: room.id, members: members.size }, "room: joined");
        // Hooks run after the lists are updated, so they see the Room as it is now.
        runHooks("room:join", room, conn);
      },

      leave(conn) {
        if (!members.delete(conn.id)) return;
        roomByConn.delete(conn.id);
        poses.delete(conn.id);
        conn.log.info({ spaceId: room.id, members: members.size }, "room: left");
        runHooks("room:leave", room, conn);
      },

      broadcast(msg, except) {
        for (const member of members.values()) {
          if (member.id !== except?.id) member.send(msg);
        }
      },

      poseOf: (conn) => poses.get(conn.id),
      setPose(conn, pose) {
        if (members.has(conn.id)) poses.set(conn.id, pose);
      },
    };
    return room;
  }

  // Run every feature's room:tick for every Room that has people in it. Like runHooks, one
  // failing hook must not stop the others (or the next tick), so each runs on its own.
  function tick(log: FastifyBaseLogger) {
    for (const room of rooms.values()) {
      if (room.size === 0) continue;
      for (const feature of features) {
        const hook = feature.hooks?.["room:tick"];
        if (!hook) continue;
        try {
          hook(room);
        } catch (err) {
          log.error({ err, feature: feature.name, spaceId: room.id }, "room: tick hook failed");
        }
      }
    }
  }

  // The tick timer, while running.
  let ticker: ReturnType<typeof setInterval> | undefined;

  return {
    open(space) {
      let room = rooms.get(space.id);
      if (!room) {
        room = createRoom(space);
        rooms.set(space.id, room);
      }
      return room;
    },
    get: (id) => rooms.get(id),
    roomOf: (conn) => roomByConn.get(conn.id),
    leaveAll(conn) {
      roomByConn.get(conn.id)?.leave(conn);
    },
    membersOfUser(userId) {
      const found: Connection[] = [];
      for (const room of rooms.values()) {
        for (const member of room.members()) {
          if (member.user.id === userId) found.push(member);
        }
      }
      return found;
    },
    startTicking(log) {
      if (ticker) return;
      ticker = setInterval(() => tick(log), 1000 / SERVER_TICK_RATE_HZ);
      log.info(`room: ticking at ${SERVER_TICK_RATE_HZ} Hz`);
    },
    stopTicking() {
      clearInterval(ticker);
      ticker = undefined;
    },
  };
}
