# chat (server)

Text chat inside a Space. A line goes to everyone in the sender's Room (the sender too),
stamped with the server's time. Nothing is stored: Phase 1 chat is not in the database, so
someone who joins later does not see earlier lines.

## Realtime messages

Schemas in `packages/protocol/src/chat.ts`.

- `chat:send` (client → server): `{ type, text }`. `text` is trimmed, then must be 1 to
  `CHAT_MAX_LENGTH` (300) characters; anything else is refused by the gateway with
  `rt:error invalid_message` before this feature sees it.
- `chat:message` (server → everyone in the Room, the sender included):
  `{ type, memberId, userId, displayName, text, time }`. `memberId` is the sender's
  connection id (as in presence, so the client can put a bubble over the right avatar),
  `userId` their user id, `displayName` their name at that moment, `time` the server's
  `Date.now()`.
- `chat:rejected` (server → the sender only): `{ type, reason, retryInMs }`. `reason` is
  `rate_limited`; `retryInMs` is how long until a line is allowed again.

## Checks, in order

1. Shape (`ChatSend`, done by the gateway): trimmed, not empty, not too long.
2. In a Room? If not, the line is ignored (normal right after a reconnect).
3. Rate limit, **per user** (not per tab): at most `CHAT_RATE_MAX_MESSAGES` lines in any
   `CHAT_RATE_WINDOW_SECONDS` (default 5 in 10 s, set in `.env` / `core/config.ts`). A
   "sliding window": the send times of the last window are kept in memory; when the window
   is full, the line is refused with `chat:rejected`.

The send times of a user are dropped on `room:leave`, but only if they have all left the
window already, so leaving and rejoining can't reset the limit. The limit is in this one
process's memory; with several server processes (Phase 3) it moves to Redis.

## Logging

Accepted lines are logged at `info` with their **length only**, never the text. Rejections
are logged at `info` with `retryInMs`.
