# debug (client)

Phase 0 checks that the stack is wired up correctly.

- `SceneLayer` (`DebugScene`): grid floor, a few toon-shaded test blocks and an FPS counter. (The
  camera is driven by the movement feature; lights are in core's Canvas.)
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
