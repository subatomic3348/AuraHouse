// Puts the data the app needs to run into the database. Phase 1 needs exactly one thing:
// the Lobby, the one WORLD Space everybody joins.
//
// Run it with `pnpm --filter server db:seed`. It is safe to run again and again: it creates
// the Lobby if it is missing, and otherwise updates its size and spawn point to the values
// below. (Running it twice never makes two Lobbies.)
import { config } from "../src/core/config";
import { createDb } from "../src/core/db";
import { SpaceOwnerType } from "../src/generated/prisma/enums";

// 32 x 16 x 32 m: 2 x 1 x 2 chunks of 16 voxels. Spawn in the middle of the floor.
const LOBBY = {
  name: "Lobby",
  ownerType: SpaceOwnerType.WORLD,
  sizeX: 32,
  sizeY: 16,
  sizeZ: 32,
  spawnX: 16,
  spawnY: 0,
  spawnZ: 16,
};

const db = createDb(config);

try {
  const existing = await db.space.findFirst({
    where: { ownerType: LOBBY.ownerType, name: LOBBY.name },
  });
  if (existing) {
    await db.space.update({ where: { id: existing.id }, data: LOBBY });
    console.log(`Lobby already there (${existing.id}), size and spawn updated.`);
  } else {
    const created = await db.space.create({ data: LOBBY });
    console.log(`Lobby created (${created.id}).`);
  }
} finally {
  await db.$disconnect();
}
