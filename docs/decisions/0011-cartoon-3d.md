# 0011: Cartoon 3D art direction (not voxels, not 2D)

Date: 2026-12-10 · Status: accepted · Replaces the "true voxels" answer in `docs/architecture.md`

## Context

Phase 1 picked "true voxels" (Minecraft-like boxes) as the look. Before Phase 2 adds offices
and portals, we revisited it, because the art direction decides how avatars, Spaces and
Phase 4 building work. The three options were voxels, a 2D top-down world (like Gather), or
cartoon 3D.

## Decision

**Cartoon 3D**, as described in `docs/art-style.md`:

- toon-shaded `MeshToonMaterial` with one shared 3-step gradient, plus `#221A2E` outlines
- one fixed palette, chunky rounded low-poly models from `.glb` kits listed in `catalog.json`
- a raised follow camera (perspective, FOV 30°, pitch 50°, 90° turns with Q/E, zoom 9–22 m)
- building with **grid-snapped kit pieces** (1 m grid, 90° turns) instead of single blocks

## Why

- **Friendly for work, not only for gamers.** A warm, chunky cartoon look suits offices and
  orgs, where Minecraft-style boxes read as a game.
- **People first.** Rounded chibi avatars show personality (and, in Phase 3, a talking mouth)
  far better than voxel heads.
- **Cheap on phones.** Toon shading + outlines need no post-processing, and kits can be
  instanced. Voxel chunks would need greedy meshing just to stay fast.
- **Simpler building.** Placing catalog pieces is easier to sync, store and moderate than
  editing 16³ voxel chunks, and free CC0 packs (KayKit, Quaternius, Kenney) give a fast start.
- **Not 2D**, because we already have React Three Fiber, real 3D depth and a turnable camera,
  and a 2D map would throw that away for a flatter, less "place-like" world.

## What it changes

- **Server, protocol and netcode: nothing.** Only what the client draws changes.
- **Client:** all materials come from `core/look/` (toon + palette); rule 11 bans
  `MeshStandardMaterial` and post-processing until Phase 5. Movement is relative to the
  camera's current 90° turn.
- **Phase 2** adds the office kit and glowing doorframe portals; avatars stay the toon placeholder.
- **Phase 4** becomes kit building: the `Chunk` model and voxel meshing in
  `architecture.md` are dropped in favour of placed objects (catalog id, grid position, turn,
  colour).
- **To update later:** `docs/architecture.md` still says "voxel" in its intro, glossary,
  Phase 4 row, data model and open questions.
