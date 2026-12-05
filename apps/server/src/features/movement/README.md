# movement (server)

The server is the authority on where everyone stands. Clients report their pose; this
feature checks it and stores the good ones in the Room (`room.setPose`). The Room itself
(core) puts every newcomer at the Space's spawn point.

## Realtime messages

Schemas and shared numbers in `packages/protocol/src/movement.ts`. A pose is
`{ position: { x, y, z }, rotation }` (feet position in meters, yaw in radians, −π..π).

- `movement:update` (client → server): `{ type, position, rotation }`. Sent about 15 times a
  second, only when the avatar moved or turned.
- `movement:correct` (server → that client): `{ type, position, rotation, reason }`. The move
  was refused; snap back to this pose (the last accepted one). `reason` is `out_of_bounds`
  or `too_fast`.

## Checks, in order

1. In a Room? If not, the update is ignored (normal right after a reconnect).
2. Inside `walkableBounds(space)`? (The same helper the client clamps with.)
3. Within the **movement budget**? Each connection has a budget in meters that refills at
   `RUN_SPEED × MOVE_SPEED_TOLERANCE` per second, up to `MOVE_MAX_BURST_SECONDS` worth. Every
   accepted move spends its length; a longer move is `too_fast`. This lets bunched-up
   messages (network jitter) through but stops teleports and speed hacks.

Rejections are logged at `info` with the reason. The budget is reset on `room:join` and
deleted on `room:leave`.
