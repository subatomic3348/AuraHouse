// Builds the Fastify HTTP app: logger + routes. It does not start listening;
// index.ts does that. Keeping them apart lets tests call app.inject() later
// without opening a real port.
import Fastify from "fastify";
import type { Config } from "./config";
import type { Db } from "./db";

export function buildApp(config: Config, db: Db) {
  const app = Fastify({
    // Fastify's built-in logger (pino) logs "incoming request" and
    // "request completed" (status code + time) for every request.
    logger: {
      level: config.LOG_LEVEL,
      // In development, pipe logs through pino-pretty for readable colored output.
      // Elsewhere, keep plain JSON, which log tools can search.
      transport:
        config.NODE_ENV === "development"
          ? { target: "pino-pretty", options: { translateTime: "HH:MM:ss", ignore: "pid,hostname" } }
          : undefined,
    },
  });

  // Health check: lets you (and later Docker / the VPS) ask "is the server up, and can it
  // reach the database?". 200 = all good, 503 (Service Unavailable) = the database is not.
  app.get("/api/health", async (request, reply) => {
    try {
      // Counting users is a real query, so it proves the database answers.
      const users = await db.user.count();
      return { ok: true, db: { ok: true, users } };
    } catch (err) {
      // Full error to the log; only a short message to the caller, so we never leak
      // connection details.
      request.log.error({ err }, "health check: database query failed");
      return reply.code(503).send({ ok: false, db: { ok: false, error: "database unreachable" } });
    }
  });

  return app;
}
