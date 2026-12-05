# movement (client)

Your own avatar walking around the current Space. Client-side only for now (Phase 1
Task 5): nothing is sent to the server yet.

- `SceneLayer` (`MovementScene`): waits until core's `useSpaceStore` has a Space (written by
  presence), then draws the floor (0..size) and your avatar at the Space's spawn point.
  One `useFrame` loop does the per-frame work: keys → camera-relative direction → speed ×
  dt → clamp to the floor bounds → facing, limb swing, follow camera.
- `VoxelAvatar`: the avatar in our art style (true voxels: boxes only), coloured from
  `me.avatar.appearance` in core's session store.
- `useKeys`: held keys (`KeyboardEvent.code`) in a ref. Ignored while typing in a text field.
- `useOrbitDrag`: left-drag on the canvas turns the camera, the wheel zooms; values in a ref.
- `config.ts`: client-only feel (camera, smoothing, limb swing). Walk/run speed and avatar
  radius are shared with the server, in `packages/protocol/src/movement.ts`.

Per-frame values live in refs, never in React or Zustand state, so walking re-renders
nothing.

Controls: WASD to walk (relative to the camera), hold Shift to run, left-drag to turn the
camera, scroll to zoom.

## Realtime messages

None yet. Task 6 adds `movement:*` (position updates and snapshots).
