// Client-only tunables for chat. The limits the server must agree on (CHAT_MAX_LENGTH) live in
// @aurahouse/protocol; the rate limit lives in the server's .env.

// How many lines the chat log keeps. Older ones are dropped (Phase 1 chat is not stored).
export const CHAT_LOG_MAX = 50;

// How long a notice like "Slow down…" stays under the input box, in milliseconds.
export const CHAT_NOTICE_MS = 4000;

// --- Speech bubbles (ChatBubbles.tsx) ---
// How long a bubble stays over the sender's head, in milliseconds.
export const CHAT_BUBBLE_MS = 5000;
// The 3D point a bubble hangs from, in meters above the avatar's feet. The same height as the
// name tag's centre (movement's NAME_TAG_HEIGHT); the bubble's CSS then lifts it by
// BUBBLE_LIFT_PX, so it always sits just above the tag, however far you zoom out.
export const BUBBLE_HEIGHT = 2.15;
export const BUBBLE_LIFT_PX = 16;
// Widest a bubble gets before its text wraps, in pixels.
export const BUBBLE_MAX_WIDTH_PX = 220;
