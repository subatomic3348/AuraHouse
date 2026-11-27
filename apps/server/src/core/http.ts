// Builds the Fastify HTTP app: logger + routes. It does not start listening;
// index.ts does that. Keeping them apart lets tests call app.inject() later
// without opening a real port.
import Fastify from "fastify";
import type { Config } from "./config";

export function buildApp(config: Config) {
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

  // Health check: lets you (and later Docker / the VPS) ask "is the server up?".
  app.get("/api/health", async () => {
    return { ok: true };
  });

  return app;
}
