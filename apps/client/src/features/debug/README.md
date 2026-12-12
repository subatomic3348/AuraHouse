# debug (client)

Phase 0 checks that the stack is wired up correctly.

- `SceneLayer` (`DebugScene`): an FPS counter, only under `pnpm dev`. On a phone, aim for 60
  (docs/art-style.md, "Phone performance budget").
- `HudLayer` (`DebugHud`) shows two panels:
  - `StatusPanel`: polls `GET /api/debug/health` every 5 s and shows whether the server
    and the database are up.
  - `RealtimePanel`: the WebSocket status (from core's `useNetStore`) and a "Send ping"
    button that shows the round-trip time.

## Realtime messages

Schemas in `packages/protocol/src/debug.ts`.

- Sends `debug:ping` `{ type, sentAt }` when the button is clicked.
- Handles `debug:pong` in `onMessage`: round trip = `Date.now() - sentAt`, stored in
  `store.ts` (`useDebugStore`).
