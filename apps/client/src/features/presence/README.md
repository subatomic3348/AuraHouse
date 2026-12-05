# presence (client)

Who is in the Space with you.

- `HudLayer` (`PresenceHud`): shows "Lobby: N here" and the names, "(you)" next to yours.
  It also joins: every time core's `useNetStore` status becomes `"open"` (first connect or
  a reconnect) it sends `presence:join`; when the connection drops it clears the list.
- `store.ts` (`usePresenceStore`): the Space, our own member id, and every member by id.
- It also keeps core's `useSpaceStore` (`core/space.ts`) up to date: set on
  `presence:state`, cleared when the connection drops. Other features (movement) read the
  Space's spawn point and size from there.

## Realtime messages

Schemas in `packages/protocol/src/presence.ts`.

- Sends `presence:join` `{ type }` when the connection opens.
- Handles in `onMessage`:
  - `presence:state`: replaces the whole store (Space, `selfId`, members).
  - `presence:join`: adds one member.
  - `presence:leave`: removes one member.
