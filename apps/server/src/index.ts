// Server entry point: load config, connect the database, build the app with the enabled
// features, attach the realtime gateway (same port), start listening. This file (not
// core) is where features get wired in.
import { createSessions } from "./core/auth";
import { config } from "./core/config";
import { createDb } from "./core/db";
import type { FeatureContext } from "./core/feature";
import { buildApp } from "./core/http";
import { attachRealtime } from "./core/realtime";
import { createRooms } from "./core/room";
import { features } from "./features";

// Prisma connects lazily: the first query opens a connection. So the server starts even
// if Postgres is down, and /api/health reports it.
const db = createDb(config);
const ctx: FeatureContext = { config, db, sessions: createSessions(config), rooms: createRooms(features) };
const app = buildApp(ctx, features);
attachRealtime(app, ctx, features);
// Every 50 ms, each Room tells its features to send out what changed (core/room.ts).
ctx.rooms.startTicking(app.log);

// On Ctrl+C (SIGINT) or a stop from Docker (SIGTERM), finish open requests, then exit.
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    app.log.info(`${signal} received, shutting down`);
    ctx.rooms.stopTicking();
    await app.close();
    await db.$disconnect();
    process.exit(0);
  });
}

try {
  await app.listen({ host: config.HOST, port: config.PORT });
} catch (err) {
  // Most common cause: the port is already in use (EADDRINUSE).
  app.log.error(err);
  process.exit(1);
}
