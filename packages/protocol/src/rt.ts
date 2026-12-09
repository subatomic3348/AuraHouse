// Messages that belong to the realtime gateway itself, not to any one feature.
import { z } from "zod";

// The first check on every incoming message: "is this an object with a string `type`?".
// looseObject lets other keys through; the feature's own schema checks those next.
export const MessageEnvelope = z.looseObject({
  type: z.string(),
});
export type MessageEnvelope = z.infer<typeof MessageEnvelope>;

// Server -> client when a message is rejected. The socket stays open.
//   bad_json         the frame was not text JSON
//   invalid_message  not an object with a `type`, or the fields don't match the schema
//   unknown_type     no enabled feature handles this `type`
//   internal         the handler threw (a server bug, details only in the server log)
export const RtError = z.strictObject({
  type: z.literal("rt:error"),
  code: z.enum(["bad_json", "invalid_message", "unknown_type", "internal"]),
  message: z.string(),
});
export type RtError = z.infer<typeof RtError>;

// How many times a second the server "ticks": each open Room sends out what changed since
// the last tick (e.g. movement:snapshot). 20 Hz = every 50 ms. Shared, so the client knows
// how far apart snapshots are meant to be.
export const SERVER_TICK_RATE_HZ = 20;

// WebSocket close code the server uses when this connection was replaced: the same user
// joined from another tab or device, and only one avatar per user is allowed. (A close code
// is a number sent with the close, saying why; 4000-4999 are free for apps to define.)
// The client must not reconnect on its own after this, or the two tabs would keep taking
// the place from each other.
export const RT_CLOSE_REPLACED = 4001;
