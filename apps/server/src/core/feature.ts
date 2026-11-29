// The feature contract on the server: the shape every feature module exports.
// Core only knows this type and how to run a list of features. It never imports a
// feature itself; src/index.ts passes in the list from features/index.ts.
import type { FastifyInstance } from "fastify";
import type { Config } from "./config";
import type { Db } from "./db";

// What core hands to every feature: shared services it may use.
export type FeatureContext = {
  config: Config;
  db: Db;
};

export type ServerFeature = {
  // Unique name. Also the URL prefix: http routes end up under /api/<name>.
  name: string;
  // Registers HTTP routes. `app` is a sub-app already prefixed with /api/<name>,
  // so a feature writes app.get("/health") and it is served at /api/<name>/health.
  http?: (app: FastifyInstance, ctx: FeatureContext) => void | Promise<void>;
  // `realtime` (message handlers) and `hooks` (room:join, room:leave, room:tick) are
  // added with the WebSocket ping task, once there is a realtime layer to run them.
};
