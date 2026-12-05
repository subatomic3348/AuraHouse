# movement (client)

Your own avatar walking around the current Space. It moves instantly on your screen
(client-side prediction) and reports its pose to the server, which only steps in to
correct an impossible move. Drawing other people comes in Task 7.

- `SceneLayer` (`MovementScene`): waits until core's `useSpaceStore` has a Space (written by
  presence), then draws the floor (0..size) and your avatar at the Space's spawn point.
  One `useFrame` loop does the per-frame work: keys → camera-relative direction → speed ×
  dt → clamp to the floor bounds → facing, limb swing, follow camera → every 1/15 s, send
  the pose if it changed. A pending server correction is applied at the start of a frame.
- `VoxelAvatar`: the avatar in our art style (true voxels: boxes only), coloured from
  `me.avatar.appearance` in core's session store.
- `useKeys`: held keys (`KeyboardEvent.code`) in a ref. Ignored while typing in a text field.
- `useOrbitDrag`: left-drag on the canvas turns the camera, the wheel zooms; values in a ref.
- `corrections.ts`: one-slot mailbox. `onMessage` puts a corrected pose in, the frame loop
  takes it out.
- `config.ts`: client-only feel (camera, smoothing, limb swing). Walk/run speed and avatar
  radius, send rate and the `walkableBounds` helper are shared with the server, in
  `packages/protocol/src/movement.ts`.

Per-frame values live in refs, never in React or Zustand state, so walking re-renders
nothing.

Controls: WASD to walk (relative to the camera), hold Shift to run, left-drag to turn the
camera, scroll to zoom.

## Realtime messages

Schemas in `packages/protocol/src/movement.ts` (details in the server README).

- `movement:update` (sent): `{ type, position, rotation }`, about 15/s, only when moved or turned.
- `movement:correct` (received): `{ type, position, rotation, reason }`. Snap to it; logged
  in the console as `[movement] server corrected you (<reason>)`.
