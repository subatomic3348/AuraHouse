// Chat feature (server): text chat inside a Space. Checks each line, rate-limits each user,
// and sends accepted lines to everyone in the sender's Room, stamped with the server time.
//   chat:send (client)  -> (the gateway already checked ChatSend: trimmed, 1-300 characters)
//                          in a Room?           no  -> ignored
//                          under the rate limit? no  -> chat:rejected to that client only
//                          yes -> chat:message to the whole Room, the sender included
// Nothing is saved: Phase 1 chat lives only as long as the message is on its way.
import { ChatSend, type ChatMessage, type ChatRejected } from "@aurahouse/protocol";
import { defineHandler, type ServerFeature } from "../../core/feature";

// The rate limit is a "sliding window": we remember when each user's recent lines were sent,
// and a new line is allowed only if fewer than CHAT_RATE_MAX_MESSAGES of them are younger
// than CHAT_RATE_WINDOW_SECONDS. Keyed by *user* id, not connection id, so opening a second
// tab (or reconnecting) does not give a fresh allowance.
//   sentAt  send times (Date.now()) still inside the window, oldest first
//   freeAt  when the newest of them leaves the window: after that, the entry is useless
type RecentSends = { sentAt: number[]; freeAt: number };
const recent = new Map<string, RecentSends>();

export const chat: ServerFeature = {
  name: "chat",

  realtime: {
    "chat:send": defineHandler(ChatSend, (msg, conn, { rooms, config }) => {
      const room = rooms.roomOf(conn);
      if (!room) {
        // Normal for a moment after a reconnect, before presence:join has put us back in.
        conn.log.debug("chat: send ignored, not in a Room");
        return;
      }

      // 1. Rate limit. Forget the send times that have left the window, then count the rest.
      const now = Date.now();
      const windowMs = config.CHAT_RATE_WINDOW_SECONDS * 1000;
      const entry = recent.get(conn.user.id) ?? { sentAt: [], freeAt: 0 };
      entry.sentAt = entry.sentAt.filter((t) => now - t < windowMs);
      if (entry.sentAt.length >= config.CHAT_RATE_MAX_MESSAGES) {
        // The oldest one leaving the window frees a slot.
        const retryInMs = entry.sentAt[0]! + windowMs - now;
        conn.log.info({ retryInMs }, "chat: rejected (rate_limited)");
        conn.send({ type: "chat:rejected", reason: "rate_limited", retryInMs } satisfies ChatRejected);
        return;
      }
      entry.sentAt.push(now);
      entry.freeAt = now + windowMs;
      recent.set(conn.user.id, entry);

      // 2. Everyone in the Room gets the same line with the same server time, the sender too.
      //    The client shows its own line only when this comes back, so all screens agree.
      room.broadcast({
        type: "chat:message",
        memberId: conn.id,
        userId: conn.user.id,
        displayName: conn.user.displayName,
        text: msg.text,
        time: now,
      } satisfies ChatMessage);
      // What people say is private: log that a line was sent and how long, never the text.
      conn.log.info({ length: msg.text.length }, "chat: message");
    }),
  },

  hooks: {
    "room:leave"(_room, conn) {
      // Forget the user's send times, but only once they no longer count: otherwise leaving
      // and joining again would be a way around the limit.
      const entry = recent.get(conn.user.id);
      if (entry && entry.freeAt <= Date.now()) recent.delete(conn.user.id);
    },
  },
};
