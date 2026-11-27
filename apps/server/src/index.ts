// Server entry point: load config, build the app, start listening.
import { config } from "./core/config";
import { buildApp } from "./core/http";

const app = buildApp(config);

// On Ctrl+C (SIGINT) or a stop from Docker (SIGTERM), finish open requests, then exit.
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    app.log.info(`${signal} received, shutting down`);
    await app.close();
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
