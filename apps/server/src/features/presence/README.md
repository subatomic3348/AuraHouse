# presence (server)

Who is in the Space with you. Phase 1 has one Space, the Lobby (created by
`pnpm --filter server db:seed`).

Joining and leaving a Room is core's job (`src/core/room.ts`). This feature asks core to put a
connection in the Lobby, and uses the `room:join` / `room:leave` hooks to tell everyone.

## Realtime messages

Schemas in `packages/protocol/src/presence.ts`. A member is
`{ id, userId, displayName, appearance }`, where `id` is the connection id. The look comes
from `conn.user`, which the avatar feature keeps current, so a newcomer always gets
everyone's latest look.

**One avatar per user, newest tab wins.** On `presence:join`, any other connection of the
same user in the Room is taken out of it (others get `presence:leave` as usual) and closed
with WebSocket close code `RT_CLOSE_REPLACED` (4001, in `packages/protocol/src/rt.ts`). That
tab stops reconnecting and offers "Use here". Phase 1 only checks the Room being joined;
with several Spaces (Phase 2) the check must cover every Room.

- `presence:join` (client → server): `{ type }`. Put me in the Lobby. Sent again after every
  reconnect. Ignored if already inside.
- `presence:state` (server → the joiner): `{ type, space, selfId, members }`. The Space
  (name, size, spawn) and everyone inside, including you (`selfId`).
- `presence:join` (server → everyone else): `{ type, member }`. Someone came in.
- `presence:leave` (server → everyone left): `{ type, memberId }`. Someone's socket closed.

## Reconnects and ghosts

- A client that loses its connection reconnects by itself and sends `presence:join` again.
  It is a new connection, so it gets a new member id; movement puts it back where it stood.
- If the old connection still looks alive (the server hasn't noticed it died), the
  "newest tab wins" rule above removes it, so there is never a duplicate.
- A connection that died silently (laptop asleep, Wi-Fi gone) is found by core's heartbeat
  (`src/core/realtime.ts`, `RT_HEARTBEAT_SECONDS`): no pong → terminated → it leaves the
  Room → `presence:leave` here, so its frozen "ghost" avatar disappears for everyone within
  10–20 s. Nothing in this feature is involved beyond the usual `room:leave` hook.

## Hooks

- `room:join`: sends `presence:state` to the newcomer and `presence:join` to the others.
- `room:leave`: sends `presence:leave` to the others.
