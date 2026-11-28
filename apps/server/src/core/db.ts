// Creates the Prisma client: the object every database query goes through
// (e.g. `db.user.count()`). Its methods are generated from prisma/schema.prisma,
// so they are fully typed.
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import type { Config } from "./config";

export type Db = PrismaClient;

export function createDb(config: Config): Db {
  // Prisma 7 talks to Postgres through a "driver adapter". PrismaPg uses the standard
  // `pg` driver and keeps a pool of open connections that queries reuse.
  const adapter = new PrismaPg({
    connectionString: config.DATABASE_URL,
    // Give up on a new connection after 2 s, so /api/health answers quickly when
    // Postgres is down instead of hanging.
    connectionTimeoutMillis: 2000,
  });
  return new PrismaClient({ adapter });
}
