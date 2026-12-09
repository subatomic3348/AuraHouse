// The feature contract on the server: the shape every feature module exports.
// Core only knows this type and how to run a list of features. It never imports a
// feature itself; src/index.ts passes in the list from features/index.ts.
import type { FastifyInstance } from "fastify";
import type { z } from "zod";
import type { Sessions } from "./auth";
import type { Config } from "./config";
import type { Db } from "./db";
import type { Connection } from "./realtime";
import type { Room, Rooms } from "./room";

// What core hands to every feature: shared services it may use.
export type FeatureContext = {
  config: Config;
  db: Db;
  // Login sessions: set/clear the session cookie, find out who is logged in.
  sessions: Sessions;
  // The live Spaces in memory: open one, find the Room a connection is in.
  rooms: Rooms;
};

// One realtime message type a feature handles: the Zod schema the message must match,
// and the function that runs once it does. The gateway checks the schema first, so
// `handle` only ever sees valid, typed messages.
export type RealtimeHandler<S extends z.ZodType = z.ZodType> = {
  schema: S;
  // Written as a method (not `handle: (...) => ...`) on purpose: it lets a handler for one
  // specific schema be stored in a list of handlers for any schema.
  handle(msg: z.infer<S>, conn: Connection, ctx: FeatureContext): void | Promise<void>;
};

// Helper so TypeScript infers the type of `msg` from the schema:
//   defineHandler(DebugPing, (msg) => { msg.sentAt /* number */ })
export function defineHandler<S extends z.ZodType>(
  schema: S,
  handle: RealtimeHandler<S>["handle"],
): RealtimeHandler<S> {
  return { schema, handle };
}

export type ServerFeature = {
  // Unique name. Also the URL prefix: http routes end up under /api/<name>.
  name: string;
  // Registers HTTP routes. `app` is a sub-app already prefixed with /api/<name>,
  // so a feature writes app.get("/health") and it is served at /api/<name>/health.
  http?: (app: FastifyInstance, ctx: FeatureContext) => void | Promise<void>;
  // Realtime message handlers, keyed by message type. Every type must start with
  // "<name>:" (e.g. "debug:ping"); the gateway refuses to start otherwise.
  realtime?: Record<string, RealtimeHandler>;
  // Called by core/room.ts. `room:join` / `room:leave`: a connection joined or left a Room,
  // after the member list is updated. `room:tick`: SERVER_TICK_RATE_HZ times a second, once
  // per Room that has people in it; the place to send out what changed since the last tick.
  hooks?: {
    "room:join"?: (room: Room, conn: Connection) => void;
    "room:leave"?: (room: Room, conn: Connection) => void;
    "room:tick"?: (room: Room) => void;
  };
};
