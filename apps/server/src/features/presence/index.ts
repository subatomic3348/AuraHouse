// Presence feature: puts a connection into the Lobby when the client asks, and tells everyone
// in the Room who is there.
//   presence:join (client asks)  -> look up the Lobby; if this user is already inside from
//                                   another tab, remove that one; rooms.open(...).join(conn)
//   room:join hook               -> presence:state to the newcomer, presence:join to the others
//   room:leave hook              -> presence:leave to the others
// Joining and leaving themselves are core's job (core/room.ts); this feature only reacts.
import {
  PresenceJoinRequest,
  RT_CLOSE_REPLACED,
  type PresenceJoined,
  type PresenceLeft,
  type PresenceMember,
  type PresenceState,
  type SpaceInfo,
} from "@aurahouse/protocol";
import type { Db } from "../../core/db";
import { defineHandler, type ServerFeature } from "../../core/feature";
import type { Connection } from "../../core/realtime";
import type { Room } from "../../core/room";

// Phase 1 has one hard-coded Space, created by prisma/seed.ts. Phase 2 replaces this lookup
// with a spaceId from the client plus canAccessSpace().
const LOBBY_NAME = "Lobby";

async function findLobby(db: Db): Promise<SpaceInfo> {
  const row = await db.space.findFirst({ where: { ownerType: "WORLD", name: LOBBY_NAME } });
  if (!row) {
    throw new Error(`no WORLD Space named "${LOBBY_NAME}": run pnpm --filter server db:seed`);
  }
  // The database keeps x/y/z as separate columns; the protocol groups them.
  return {
    id: row.id,
    name: row.name,
    size: { x: row.sizeX, y: row.sizeY, z: row.sizeZ },
    spawn: { x: row.spawnX, y: row.spawnY, z: row.spawnZ },
  };
}

// What others may see of a connection. Never put the whole Connection in a message.
// conn.user holds the current look (the avatar feature updates it when it changes).
function toMember(conn: Connection): PresenceMember {
  return {
    id: conn.id,
    userId: conn.user.id,
    displayName: conn.user.displayName,
    appearance: conn.user.appearance,
  };
}

// One avatar per user: the newest tab wins. Every other connection of the same user in this
// Room leaves it right away (so nobody, not even the new tab, sees a duplicate for a moment)
// and is closed with RT_CLOSE_REPLACED, so that tab shows a message instead of reconnecting.
// Phase 1 has one Space, so looking in this Room is enough; with several Spaces (Phase 2)
// this must look in every Room.
function replaceOlderTabs(room: Room, conn: Connection) {
  for (const other of room.members()) {
    if (other.id === conn.id || other.user.id !== conn.user.id) continue;
    other.log.info({ replacedBy: conn.id }, "presence: replaced by a newer tab");
    room.leave(other);
    other.close(RT_CLOSE_REPLACED, "opened in another tab");
  }
}

export const presence: ServerFeature = {
  name: "presence",

  realtime: {
    "presence:join": defineHandler(PresenceJoinRequest, async (_msg, conn, { db, rooms }) => {
      const lobby = await findLobby(db);
      const room = rooms.open(lobby);
      replaceOlderTabs(room, conn);
      // Does nothing if this connection is already in the Lobby.
      room.join(conn);
    }),
  },

  hooks: {
    "room:join"(room, conn) {
      conn.send({
        type: "presence:state",
        space: room.space,
        selfId: conn.id,
        members: room.members().map(toMember),
      } satisfies PresenceState);
      room.broadcast({ type: "presence:join", member: toMember(conn) } satisfies PresenceJoined, conn);
    },

    "room:leave"(room, conn) {
      // `conn` is already out of the Room, so it doesn't get this itself.
      room.broadcast({ type: "presence:leave", memberId: conn.id } satisfies PresenceLeft);
    },
  },
};
