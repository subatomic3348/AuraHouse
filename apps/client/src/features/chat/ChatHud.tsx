// HUD panel at the bottom-left: the chat log, and a one-line input to say something.
//
// Keys:
//   Enter (while walking)       focus the input, so you can type
//   Enter (in the input)        send the line (if not empty), then go back to walking
//   Esc   (in the input)        go back to walking; what you typed stays for later
//
// WASD while typing: the movement feature's useKeys ignores key presses whose target is a
// text field, so letters you type go into the input and the avatar stands still. Nothing
// here has to tell movement anything; "focused input" is the whole signal.
//
// Our own line is not added to the log when we send it. It appears when the server sends it
// back as chat:message, like everyone else's, so every screen shows the same line and time.
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { CHAT_MAX_LENGTH, ChatText, type ChatSend } from "@aurahouse/protocol";
import { send } from "../../core/net";
import { useNetStore } from "../../core/store";
import { showNotice, useChatStore } from "./store";

// True when the keyboard is already in some text field (ours or another panel's, like the
// avatar name). Then a global Enter belongs to that field, not to us.
function isTypingSomewhere(): boolean {
  const el = document.activeElement;
  return (
    el instanceof HTMLInputElement ||
    el instanceof HTMLTextAreaElement ||
    (el instanceof HTMLElement && el.isContentEditable)
  );
}

// "14:05", in the user's own time zone (the server's time, shown on our clock).
function formatTime(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function ChatHud() {
  const messages = useChatStore((s) => s.messages);
  const notice = useChatStore((s) => s.notice);
  const connected = useNetStore((s) => s.status === "open");
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);

  // Enter anywhere (while not typing) focuses the input. A listener on the whole window,
  // because while walking the keyboard focus is on the page, not on any element of ours.
  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Enter" || isTypingSomewhere()) return;
      // Stop the browser from doing anything else with this Enter (like "clicking" a
      // focused button).
      e.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Keep the newest line in view: whenever a line is added, scroll the log to the bottom.
  useEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  function onInputKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      input.current?.blur();
      return;
    }
    // isComposing: the user is building a character with an input method (e.g. Japanese);
    // that Enter confirms the character, it must not send.
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;

    // Empty (or only spaces): just leave the chat, like in most games.
    if (draft.trim() === "") {
      setDraft("");
      input.current?.blur();
      return;
    }
    // Same check the server does (trim, 1-300 characters). The server checks again anyway.
    const text = ChatText.safeParse(draft);
    if (!text.success) {
      showNotice(text.error.issues[0]?.message ?? "invalid message");
      return;
    }
    if (!send({ type: "chat:send", text: text.data } satisfies ChatSend)) {
      // Not connected: keep the draft so nothing typed is lost.
      showNotice("Not connected, try again in a moment.");
      return;
    }
    setDraft("");
    input.current?.blur();
  }

  return (
    <section style={panel}>
      <div ref={log} style={logStyle}>
        {messages.length === 0 && <div style={{ color: "#9aa0aa" }}>No messages yet. Say hi!</div>}
        {messages.map((m, i) => (
          // No message id in Phase 1; time + member + position is unique enough for a key.
          <div key={`${m.time}-${m.memberId}-${i}`} style={{ overflowWrap: "anywhere" }}>
            <span style={{ color: "#9aa0aa" }}>{formatTime(m.time)} </span>
            <strong>{m.displayName}:</strong> {m.text}
          </div>
        ))}
      </div>
      <input
        ref={input}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onInputKeyDown}
        maxLength={CHAT_MAX_LENGTH}
        disabled={!connected}
        placeholder={connected ? "Press Enter to chat" : "Connecting…"}
        style={inputStyle}
      />
      {notice && <div style={{ color: "#ffb4a8", marginTop: 4 }}>{notice}</div>}
    </section>
  );
}

// position: fixed puts the panel at the bottom-left of the window, wherever the HUD layer
// itself sits on the page.
const panel: CSSProperties = {
  position: "fixed",
  left: 16,
  bottom: 16,
  width: 360,
  padding: 8,
  borderRadius: 8,
  background: "rgba(20, 22, 30, 0.8)",
  color: "white",
  font: "14px system-ui, sans-serif",
};

const logStyle: CSSProperties = {
  maxHeight: 180,
  overflowY: "auto",
  marginBottom: 6,
  lineHeight: 1.4,
};

const inputStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "6px 8px",
  border: "1px solid #4f8cff",
  borderRadius: 4,
  background: "rgba(255, 255, 255, 0.95)",
  font: "inherit",
};
