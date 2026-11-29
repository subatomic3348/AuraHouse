// Messages owned by the debug feature. Phase 0 uses them to prove the realtime channel
// works end to end: the client sends debug:ping, the server answers debug:pong.
import { z } from "zod";

// Client -> server. `sentAt` is the client's clock (ms, from Date.now()). The server sends
// it back unchanged, so the client can compute the round-trip time: Date.now() - sentAt.
// strictObject rejects any extra keys, so a message is exactly this shape or nothing.
export const DebugPing = z.strictObject({
  type: z.literal("debug:ping"),
  sentAt: z.number(),
});
export type DebugPing = z.infer<typeof DebugPing>;

// Server -> client. `serverTime` is the server's clock when it answered.
export const DebugPong = z.strictObject({
  type: z.literal("debug:pong"),
  sentAt: z.number(),
  serverTime: z.number(),
});
export type DebugPong = z.infer<typeof DebugPong>;
