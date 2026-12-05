# movement (client)

Your own avatar walking around the current Space. It moves instantly on your screen
(client-side prediction) and reports its pose to the server, which only steps in to
correct an impossible move. Everyone else is drawn from the server's snapshots, 100 ms in
the past, sliding smoothly between them (interpolation).

- `SceneLayer` (`MovementScene`): waits until core's `useSpaceStore` has a Space (written by
  presence), then draws the floor (0..size) and your avatar at the Space's spawn point.
  One `useFrame` loop does the per-frame work: keys → camera-relative direction → speed ×
  dt → clamp to the floor bounds → facing, limb swing, follow camera → every 1/15 s, send
  the pose if it changed. A pending server correction is applied at the start of a frame.
- `VoxelAvatar`: the avatar in our art style (true voxels: boxes only). Yours is coloured from
  `me.avatar.appearance` in core's session store, the others from their snapshot.
  `stepWalkCycle` swings the limbs by distance walked; used for every avatar.
- `remotes.ts`: the other players. `applySnapshot` adds each pose to a per-player buffer
  stamped with the server's `time`; `sampleRemote` gives the pose at any moment by
  interpolating between the two samples around it. Render time = now (in server time, via
  a smoothed clock offset) − `INTERPOLATION_DELAY_MS`. After a silence (the player stood
  still) a copy of the last pose is inserted one tick before the new one, so a walk starts
  smoothly instead of jumping. Only the list of players (id → appearance) is in a Zustand
  store (`useRemoteStore`); poses are plain module data.
- `RemotePlayers`: one `VoxelAvatar` per remote player, placed every frame from
  `sampleRemote`. Remotes are cleared when the Space changes or the connection drops.
- `math.ts`: `clamp`, `damp`, `wrapAngle`, `turnTowards`, `lerp`, shared by all of the above.
- `useKeys`: held keys (`KeyboardEvent.code`) in a ref. Ignored while typing in a text field.
- `useOrbitDrag`: left-drag on the canvas turns the camera, the wheel zooms; values in a ref.
- `corrections.ts`: one-slot mailbox. `onMessage` puts a corrected pose in, the frame loop
  takes it out.
- `config.ts`: client-only feel (camera, smoothing, limb swing, clock smoothing). Walk/run
  speed, avatar radius, send rate, interpolation delay and the `walkableBounds` helper are
  shared with the server in `packages/protocol/src/movement.ts`; the tick rate is in
  `packages/protocol/src/rt.ts`.

Per-frame values live in refs, never in React or Zustand state, so walking re-renders
nothing.

Controls: WASD to walk (relative to the camera), hold Shift to run, left-drag to turn the
camera, scroll to zoom.

## Realtime messages

Schemas in `packages/protocol/src/movement.ts` (details in the server README).

- `movement:update` (sent): `{ type, position, rotation }`, about 15/s, only when moved or turned.
- `movement:correct` (received): `{ type, position, rotation, reason }`. Snap to it; logged
  in the console as `[movement] server corrected you (<reason>)`.
- `movement:snapshot` (received): `{ type, time, players, left }`, up to 20/s: the others who
  moved (with `appearance` the first time) and who left. Fed to `applySnapshot`.
