// A Room will be one live Space held in memory: the set of sockets currently in that
// Space, plus its per-frame state (positions, who is speaking...). Messages for a Space
// go only to the sockets in its Room, which is how a gated Space stays private.
//
// This is only the shape for now. Rooms get implemented when there is something to put
// in them (Phase 1: join a Space, movement). Keeping the gateway and features behind this
// interface means the implementation can change later (e.g. to Colyseus) without
// touching them.
import type { Connection } from "./realtime";

export interface Room {
  // Same id as the Space it holds.
  readonly id: string;
  // How many connections are in the Room right now.
  readonly size: number;
  join(conn: Connection): void;
  leave(conn: Connection): void;
  // Send one message to everyone in the Room, optionally skipping one connection
  // (usually the sender).
  broadcast<M extends { type: string }>(msg: M, except?: Connection): void;
}
