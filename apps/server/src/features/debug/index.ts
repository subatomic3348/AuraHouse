// Debug feature: Phase 0 checks that the stack works.
// - GET /api/debug/health reports whether the server can reach the database.
// - The realtime message debug:ping is answered with debug:pong.
import { DebugPing, type DebugPong } from "@aurahouse/protocol";
import { defineHandler, type ServerFeature } from "../../core/feature";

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

  realtime: {
    // By the time this runs, the gateway has already checked the message against
    // DebugPing, so msg.sentAt is guaranteed to be a number.
    "debug:ping": defineHandler(DebugPing, (msg, conn) => {
      conn.send({ type: "debug:pong", sentAt: msg.sentAt, serverTime: Date.now() } satisfies DebugPong);
    }),
  },
};
