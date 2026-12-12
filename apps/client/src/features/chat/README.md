# chat (client)

Text chat with everyone in the current Space.

- `HudLayer` (`ChatHud`): a panel at the bottom-left with the last `CHAT_LOG_MAX` (50)
  lines (`HH:MM Name: text`, newest at the bottom) and a one-line input
  (`maxLength` = `CHAT_MAX_LENGTH`, shared with the server).
  - **Enter** while walking focuses the input. **Enter** in the input sends the line and
    returns to walking (an empty line just returns). **Esc** returns without sending and
    keeps the draft.
  - The draft is checked with the shared `ChatText` schema first; the server checks again.
  - Our own line is not added on send: it shows up when the server's `chat:message` comes
    back, so all screens show the same line with the same server time.
  - Disabled ("Connecting…") while the realtime connection is not open.
- `SceneLayer` (`ChatBubbles`): a speech bubble over the sender's head (yours too) for
  `CHAT_BUBBLE_MS` (6 s): a white pill with a dark outline, a tail and Nunito text. It pops in
  (`BUBBLE_POP_MS`) and fades out over the last `BUBBLE_FADE_MS`. One per person: a new line
  replaces the old bubble and restarts the timer. The avatars are drawn by movement, so each
  bubble is wrapped in core's `FollowAvatar`, which finds the avatar by the message's
  `memberId` and keeps the bubble on it; no avatar drawn = no bubble. A drei `<Html>` label
  hung at core's `NAME_TAG_HEIGHT` and lifted `BUBBLE_LIFT_PX` above the tag with CSS, so long
  lines wrap (at `BUBBLE_MAX_WIDTH_PX`) and grow upwards. All bubbles are cleared when the
  Space changes or the connection drops.
- **WASD while typing**: movement's `useKeys` ignores key presses aimed at a text field, so
  typing never moves the avatar. Chat does not need to tell movement anything.
- `store.ts`: `useChatStore` (the lines, a short notice, the bubbles). `addMessage` keeps the
  log at `CHAT_LOG_MAX`; `showNotice` shows a line under the input for `CHAT_NOTICE_MS`;
  `showBubble` / `clearBubbles` manage the bubbles and their timers.
- `config.ts`: client-only numbers (log size, notice time, bubble time, animation, lift and width).

The log is only in memory: a reload empties it (Phase 1 chat is not stored).

## Realtime messages

Schemas in `packages/protocol/src/chat.ts` (details in the server README).

- `chat:send` (sent): `{ type, text }`.
- `chat:message` (received): `{ type, memberId, userId, displayName, text, time }` → added to
  the log and shown as a bubble over that member's avatar.
- `chat:rejected` (received): `{ type, reason, retryInMs }` → notice "Slow down: you can send
  again in N s."
