// Server entry point: load config, connect the database, build the app, start listening.
import { config } from "./core/config";
import { createDb } from "./core/db";
import { buildApp } from "./core/http";

// Prisma connects lazily: the first query opens a connection. So the server starts even
// if Postgres is down, and /api/health reports it.
const db = createDb(config);
const app = buildApp(config, db);

// On Ctrl+C (SIGINT) or a stop from Docker (SIGTERM), finish open requests, then exit.
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    app.log.info(`${signal} received, shutting down`);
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
