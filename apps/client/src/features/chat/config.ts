// Client-only tunables for chat. The limits the server must agree on (CHAT_MAX_LENGTH) live in
// @aurahouse/protocol; the rate limit lives in the server's .env.

// How many lines the chat log keeps. Older ones are dropped (Phase 1 chat is not stored).
export const CHAT_LOG_MAX = 50;

// How long a notice like "Slow down…" stays under the input box, in milliseconds.
export const CHAT_NOTICE_MS = 4000;

// --- Speech bubbles (ChatBubbles.tsx) ---
// How long a bubble stays over the sender's head, in milliseconds (the style guide's 6 s).
export const CHAT_BUBBLE_MS = 6000;
// The pop-in at the start and the fade-out at the end of those 6 s.
export const BUBBLE_POP_MS = 150;
export const BUBBLE_FADE_MS = 400;
// How far above the name tag's centre (core's NAME_TAG_HEIGHT) the bubble's tail ends, in
// pixels. In pixels, not metres, so it stays just above the tag however far you zoom out.
export const BUBBLE_LIFT_PX = 24;
// Widest a bubble gets before its text wraps, in pixels.
export const BUBBLE_MAX_WIDTH_PX = 220;
