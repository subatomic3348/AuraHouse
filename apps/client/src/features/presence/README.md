# presence (client)

Who is in the Space with you.

- `HudLayer` (`PresenceHud`): shows "Lobby: N here" and the names, "(you)" next to yours.
  It also joins: every time core's `useNetStore` status becomes `"open"` (first connect or
  a reconnect) it sends `presence:join`; when the connection drops it clears the list.
- `store.ts` (`usePresenceStore`): the Space, our own member id, and every member by id.
- It also keeps core's `useSpaceStore` (`core/space.ts`) up to date: the Space and our own
  member id (`selfId`), set on `presence:state`, cleared when the connection drops. Other
  features read them there: movement the Space's spawn point and size, movement and chat
  our member id (to register our avatar's anchor and find it again).
- Same for core's `useLooksStore` (`core/looks.ts`): every member's display name and
  appearance, filled on `presence:state` / `presence:join`, removed on `presence:leave`,
  emptied when the connection drops. Movement draws avatars from it; the avatar feature
  updates it when someone changes their look. The names list reads it too, so a rename
  shows up here at once.

## Reconnects

When the connection drops, core (`core/net.ts`) retries by itself (1 s, 2 s, 4 s, … up to
10 s). Meanwhile the list, the Space and the looks are cleared, so the scene empties and no
stale avatars stay on screen. Once it is open again, `PresenceHud` sends `presence:join`,
the server answers with a fresh `presence:state`, and movement puts our avatar back where
it stood. Others who vanish without saying goodbye are removed by the server's heartbeat
(see the server README), which reaches us as a normal `presence:leave`.

## Realtime messages

Schemas in `packages/protocol/src/presence.ts`.

- Sends `presence:join` `{ type }` when the connection opens.
- Handles in `onMessage`:
  - `presence:state`: replaces the whole store (Space, `selfId`, members).
  - `presence:join`: adds one member.
  - `presence:leave`: removes one member.
