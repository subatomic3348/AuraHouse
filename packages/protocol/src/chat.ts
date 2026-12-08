// Messages owned by the chat feature: text chat inside one Space (its Room).
//
//   chat:send      client -> server        "please say this"
//   chat:message   server -> whole Room    "member X said this, at this server time"
//                                          (the sender gets it too, like everyone else)
//   chat:rejected  server -> the sender    "not sent: you are sending too fast"
//
// Phase 1 chat is not stored anywhere: who joins later does not see earlier lines.
import { z } from "zod";

// Longest chat line, in characters. The server refuses longer ones; the client's input box
// uses the same number as its maxLength, so honest users never hit the server check.
// (JavaScript counts UTF-16 units, so one emoji counts as 2.)
export const CHAT_MAX_LENGTH = 300;

// The text of one line. trim() runs first, so "  hi  " becomes "hi" and "   " (only spaces)
// is refused by min(1) as empty.
export const ChatText = z
  .string()
  .trim()
  .min(1, "must not be empty")
  .max(CHAT_MAX_LENGTH, `must be at most ${CHAT_MAX_LENGTH} characters`);

// Client -> server.
export const ChatSend = z.strictObject({
  type: z.literal("chat:send"),
  text: ChatText,
});
export type ChatSend = z.infer<typeof ChatSend>;

// Server -> everyone in the Room.
//   memberId     the sender's connection id (as in presence): which avatar gets the bubble
//   userId       the sender's user id: who it really was, stable across tabs and reconnects
//   displayName  the sender's name when they sent it, so the log still reads right later
//   time         the server's clock (Date.now()) when it accepted the line
export const ChatMessage = z.strictObject({
  type: z.literal("chat:message"),
  memberId: z.string(),
  userId: z.string(),
  displayName: z.string(),
  text: z.string(),
  time: z.number(),
});
export type ChatMessage = z.infer<typeof ChatMessage>;

// Server -> only the sender, when a chat:send was refused after its shape was fine.
//   rate_limited  too many lines too quickly; `retryInMs` = how long until one is allowed again
export const ChatRejected = z.strictObject({
  type: z.literal("chat:rejected"),
  reason: z.enum(["rate_limited"]),
  retryInMs: z.number(),
});
export type ChatRejected = z.infer<typeof ChatRejected>;

// Any chat message the server sends.
export const ChatServerMessage = z.discriminatedUnion("type", [ChatMessage, ChatRejected]);
export type ChatServerMessage = z.infer<typeof ChatServerMessage>;
