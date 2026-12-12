# movement (client)

Your own avatar walking around the current Space. It moves instantly on your screen
(client-side prediction) and reports its pose to the server, which only steps in to
correct an impossible move. Everyone else is drawn from the server's snapshots, 100 ms in
the past, sliding smoothly between them (interpolation).

- `SceneLayer` (`MovementScene`): waits until core's `useSpaceStore` has a Space (written by
  presence), then draws your avatar at the Space's spawn point. (The ground you see is drawn
  by the world feature.)
  One `useFrame` loop does the per-frame work: keys → camera-relative direction → speed ×
  dt → clamp to the floor bounds → facing, limb swing, follow camera → every 1/15 s, send
  the pose if it changed. A pending server correction is applied at the start of a frame.
- Avatars are drawn with core's `ToonAvatar` (`core/look/ToonAvatar.tsx`: spheres and
  cylinders, hair, outlines, idle breathing). Skin and hair come from a hash of the user
  id; the shirt is the chosen body colour snapped to the palette. Yours gets its user id and
  appearance from core's session store, the others from core's looks store (`core/looks.ts`,
  filled by presence, updated by the avatar feature; grey until known).
- `walkCycle.ts`: `stepWalkCycle` swings the limbs by distance walked; used for every avatar.
- `remotes.ts`: the other players. `applySnapshot` adds each pose to a per-player buffer
  stamped with the server's `time`; `sampleRemote` gives the pose at any moment by
  interpolating between the two samples around it. Render time = now (in server time, via
  a smoothed clock offset) − `INTERPOLATION_DELAY_MS`. After a silence (the player stood
  still) a copy of the last pose is inserted one tick before the new one, so a walk starts
  smoothly instead of jumping. Only the list of players (which ids exist) is in a
  Zustand store (`useRemoteStore`); poses are plain module data.
- `NameTag`: the name above an avatar (yours from the session store, the others from the
  looks store). A drei `<Html>` label: a DOM `<div>` that follows a 3D point, so it is
  crisp, faces the camera and needs no font file. Height in `config.ts` (`NAME_TAG_HEIGHT`).
- `RemotePlayers`: one `ToonAvatar` + `NameTag` per remote player, placed every frame from
  `sampleRemote`. Remotes are cleared when the Space changes or the connection drops.
- **Anchors**: every avatar's `<group>` (yours under `selfId` from core's `useSpaceStore`,
  the others under their member id) is registered in core's `core/avatars.ts`, so other
  features can attach things to it (chat's speech bubbles) without importing movement.
- `math.ts`: `clamp`, `damp`, `wrapAngle`, `turnTowards`, `lerp`, shared by all of the above.
- `useKeys`: held keys (`KeyboardEvent.code`) in a ref. Ignored while typing in a text field.
- `useFollowCamera`: Q / E turn the camera 90° around the avatar, left-drag turns it freely
  and snaps to the nearest 90° step on release (dragging up/down tilts it 15–70° to look
  ahead, springing back to 50° on release), the wheel zooms (9–35 m);
  it stores the target yaw and distance in a ref, and the frame loop glides the camera
  there. Raised follow camera from `docs/art-style.md`: FOV 30°, fixed 50° pitch.
- `corrections.ts`: one-slot mailbox. `onMessage` puts a corrected pose in (from
  `movement:correct`, or the `self` of the snapshot after joining), the frame loop takes it
  out at the start of the next frame, jumps the avatar and the camera there.
- `config.ts`: client-only feel (camera, smoothing, limb swing, clock smoothing). Walk/run
  speed, avatar radius, send rate, interpolation delay and the `walkableBounds` helper are
  shared with the server in `packages/protocol/src/movement.ts`; the tick rate is in
  `packages/protocol/src/rt.ts`.

Per-frame values live in refs, never in React or Zustand state, so walking re-renders
nothing.

Controls: WASD to walk (relative to the camera's current 90° turn), hold Shift to run, Q / E
or left-drag to turn the camera, scroll to zoom.

## Realtime messages

Schemas in `packages/protocol/src/movement.ts` (details in the server README).

- `movement:update` (sent): `{ type, position, rotation }`, about 15/s, only when moved or turned.
- `movement:correct` (received): `{ type, position, rotation, reason }`. Snap to it; logged
  in the console as `[movement] server corrected you (<reason>)`.
- `movement:snapshot` (received): `{ type, time, players, left, self? }`, up to 20/s: the
  others who moved and who left. Fed to `applySnapshot`. The first one after joining also
  has `self`, where the server put us: the spawn point, or where we stood before a
  reconnect/reload. It goes into the corrections mailbox, so we start there.
