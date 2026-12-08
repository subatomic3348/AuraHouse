# movement (server)

The server is the authority on where everyone stands. Clients report their pose; this
feature checks it and stores the good ones in the Room (`room.setPose`). The Room itself
(core) puts every newcomer at the Space's spawn point; this feature moves a returning user
back to where they stood (see "Back where you were"). Every tick (core calls `room:tick`
`SERVER_TICK_RATE_HZ` = 20 times a second) it sends each client the others who moved.

## Realtime messages

Schemas and shared numbers in `packages/protocol/src/movement.ts`. A pose is
`{ position: { x, y, z }, rotation }` (feet position in meters, yaw in radians, −π..π).

- `movement:update` (client → server): `{ type, position, rotation }`. Sent about 15 times a
  second, only when the avatar moved or turned.
- `movement:correct` (server → that client): `{ type, position, rotation, reason }`. The move
  was refused; snap back to this pose (the last accepted one). `reason` is `out_of_bounds`
  or `too_fast`.
- `movement:snapshot` (server → client): `{ type, time, players, left, self? }`. `players` are the
  _other_ members whose pose changed since the last tick, each `{ id, position, rotation }`;
  `left` are member ids that left. `time` is the server's `Date.now()`. How a player looks
  is not in here: presence sends it on join, the avatar feature when it changes. `self` is
  only in the snapshot sent right after joining: your own pose (spawn or restored).

## Snapshots

- On `room:join`, the newcomer immediately gets one snapshot with **everyone** else, so
  people standing still show up too, plus `self`. The newcomer is marked _changed_, so the next tick
  tells the others about it.
- An accepted `movement:update` marks the sender _changed_.
- On `room:tick`, the changed members of that Room are collected (and unmarked). Each member
  gets one snapshot of those minus itself, plus who left. A member with nothing to hear about
  gets nothing, so a quiet Room sends no traffic.

## Checks, in order

1. In a Room? If not, the update is ignored (normal right after a reconnect).
2. Inside `walkableBounds(space)`? (The same helper the client clamps with.)
3. Within the **movement budget**? Each connection has a budget in meters that refills at
   `RUN_SPEED × MOVE_SPEED_TOLERANCE` per second, up to `MOVE_MAX_BURST_SECONDS` worth. Every
   accepted move spends its length; a longer move is `too_fast`. This lets bunched-up
   messages (network jitter) through but stops teleports and speed hacks.

Rejections are logged at `info` with the reason. The budget is reset on `room:join` and
deleted on `room:leave`.

## Back where you were

A reconnect, a reload or a new tab is a new connection, which the Room would put at the
spawn point. So this feature keeps `lastPoses`: **user id** → `{ spaceId, pose, leftAt }`,
updated with every accepted move (so the client can never choose where it comes back).

- `room:leave` starts the countdown (`leftAt = now`) and deletes entries older than
  `MOVE_RESTORE_SECONDS` (config, default 300).
- `room:join`: if the user has an entry for this Space that is still fresh and still inside
  the bounds, `room.setPose` puts them there (logged as `movement: restored last pose`). The
  join snapshot's `self` tells the client. Others hear about the newcomer only on the next
  tick, by which time the pose is already restored, so nobody sees them at spawn first.
- Memory only: after a server restart everyone starts at the spawn point again.
