// The chat feature's state: the recent lines, a short notice for the user (e.g. "Slow
// down"), and the speech bubbles over people's heads. onMessage (index.ts) and ChatHud write
// it; ChatHud and ChatBubbles read it.
import { create } from "zustand";
import type { ChatMessage } from "@aurahouse/protocol";
import { CHAT_BUBBLE_MS, CHAT_LOG_MAX, CHAT_NOTICE_MS } from "./config";

type ChatState = {
  // Oldest first, at most CHAT_LOG_MAX.
  messages: ChatMessage[];
  // Shown under the input box for a few seconds, then cleared. Null = nothing to say.
  notice: string | null;
  // Member id -> what they said last, while it is still shown over their head. One bubble per
  // person: a new line replaces the old one.
  bubbles: Record<string, string>;
};

export const useChatStore = create<ChatState>()(() => ({ messages: [], notice: null, bubbles: {} }));

// Add one line, dropping the oldest when the log is full. A new array, so Zustand notices.
export function addMessage(msg: ChatMessage) {
  useChatStore.setState((s) => ({ messages: [...s.messages, msg].slice(-CHAT_LOG_MAX) }));
}

// The timer that clears the current notice. A new notice restarts it.
let noticeTimer: ReturnType<typeof setTimeout> | undefined;

export function showNotice(text: string) {
  clearTimeout(noticeTimer);
  useChatStore.setState({ notice: text });
  noticeTimer = setTimeout(() => useChatStore.setState({ notice: null }), CHAT_NOTICE_MS);
}

// Member id -> the timer that removes their bubble. A new line from them restarts it, so the
// new bubble gets its full CHAT_BUBBLE_MS.
const bubbleTimers = new Map<string, ReturnType<typeof setTimeout>>();

export function showBubble(memberId: string, text: string) {
  clearTimeout(bubbleTimers.get(memberId));
  useChatStore.setState((s) => ({ bubbles: { ...s.bubbles, [memberId]: text } }));
  bubbleTimers.set(
    memberId,
    setTimeout(() => {
      bubbleTimers.delete(memberId);
      useChatStore.setState((s) => {
        const bubbles = { ...s.bubbles };
        delete bubbles[memberId];
        return { bubbles };
      });
    }, CHAT_BUBBLE_MS),
  );
}

// Remove every bubble at once (we left the Space or lost the connection).
export function clearBubbles() {
  for (const timer of bubbleTimers.values()) clearTimeout(timer);
  bubbleTimers.clear();
  useChatStore.setState({ bubbles: {} });
}
