# presence (server)

Who is in the Space with you. Phase 1 has one Space, the Lobby (created by
`pnpm --filter server db:seed`).

Joining and leaving a Room is core's job (`src/core/room.ts`). This feature asks core to put a
connection in the Lobby, and uses the `room:join` / `room:leave` hooks to tell everyone.

## Realtime messages

Schemas in `packages/protocol/src/presence.ts`. A member is
`{ id, userId, displayName }`, where `id` is the connection id (two tabs = two members).

- `presence:join` (client → server): `{ type }`. Put me in the Lobby. Sent again after every
  reconnect. Ignored if already inside.
- `presence:state` (server → the joiner): `{ type, space, selfId, members }`. The Space
  (name, size, spawn) and everyone inside, including you (`selfId`).
- `presence:join` (server → everyone else): `{ type, member }`. Someone came in.
- `presence:leave` (server → everyone left): `{ type, memberId }`. Someone's socket closed.

## Hooks

- `room:join`: sends `presence:state` to the newcomer and `presence:join` to the others.
- `room:leave`: sends `presence:leave` to the others.
