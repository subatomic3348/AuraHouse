// Builds the Fastify HTTP app: logger + the http routes of every feature it is given.
// It does not start listening; index.ts does that. Keeping them apart lets tests call
// app.inject() later without opening a real port.
import Fastify from "fastify";
import type { Config } from "./config";
import type { Db } from "./db";
import type { FeatureContext, ServerFeature } from "./feature";

export function buildApp(config: Config, db: Db, features: ServerFeature[]) {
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

  // Run each feature's http part inside its own Fastify plugin (an isolated sub-app).
  // `prefix` puts every route the feature registers under /api/<name>.
  const ctx: FeatureContext = { config, db };
  for (const feature of features) {
    const registerRoutes = feature.http;
    if (registerRoutes) {
      app.register(async (scope) => registerRoutes(scope, ctx), { prefix: `/api/${feature.name}` });
    }
  }
  app.log.info(`features: ${features.map((f) => f.name).join(", ") || "(none)"}`);

  return app;
}
