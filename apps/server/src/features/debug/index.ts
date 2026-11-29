// Debug feature: Phase 0 checks that the stack works. For now one route,
// GET /api/debug/health, which reports whether the server can reach the database.
import type { ServerFeature } from "../../core/feature";

export const debug: ServerFeature = {
  name: "debug",

  http(app, { db }) {
    // Health check: lets you (and later Docker / the VPS) ask "is the server up, and can it
    // reach the database?". 200 = all good, 503 (Service Unavailable) = the database is not.
    app.get("/health", async (request, reply) => {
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
  },
};
