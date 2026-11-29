# debug (client)

Phase 0 checks that the stack is wired up correctly.

- `SceneLayer` (`DebugScene`): grid floor, a few voxel blocks, lights, orbit camera
  controls and an FPS counter.
- `HudLayer` (`StatusPanel`): polls `GET /api/debug/health` every 5 s and shows whether
  the server and the database are up.

## Realtime messages

None yet.
