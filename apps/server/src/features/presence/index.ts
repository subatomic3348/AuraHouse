// Presence feature: puts a connection into the Lobby when the client asks, and tells everyone
// in the Room who is there.
//   presence:join (client asks)  -> look up the Lobby, rooms.open(...).join(conn)
//   room:join hook               -> presence:state to the newcomer, presence:join to the others
//   room:leave hook              -> presence:leave to the others
// Joining and leaving themselves are core's job (core/room.ts); this feature only reacts.
import {
  PresenceJoinRequest,
  type PresenceJoined,
  type PresenceLeft,
  type PresenceMember,
  type PresenceState,
  type SpaceInfo,
} from "@aurahouse/protocol";
import type { Db } from "../../core/db";
import { defineHandler, type ServerFeature } from "../../core/feature";
import type { Connection } from "../../core/realtime";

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
function toMember(conn: Connection): PresenceMember {
  return { id: conn.id, userId: conn.user.id, displayName: conn.user.displayName };
}

export const presence: ServerFeature = {
  name: "presence",

  realtime: {
    "presence:join": defineHandler(PresenceJoinRequest, async (_msg, conn, { db, rooms }) => {
      const lobby = await findLobby(db);
      // Does nothing if this connection is already in the Lobby.
      rooms.open(lobby).join(conn);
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
