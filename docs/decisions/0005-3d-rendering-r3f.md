# 0005: 3D rendering with three.js, React Three Fiber and drei

Date: 2026-11-29 · Status: accepted

## Context

AuraHouse is a 3D world in the browser. We need a WebGL renderer, and we want the 3D scene
written with the same model as the rest of the UI (React components, props, state).

## Decision

- **three** (0.187): the standard WebGL library. It owns the scene graph, cameras,
  meshes, materials, lights and the renderer.
- **@react-three/fiber** (R3F, v9, the line that supports React 19): a React renderer for
  three.js. `<mesh>`, `<boxGeometry>` etc. in JSX become three.js objects; `<Canvas>`
  sets up the scene, camera, renderer and render loop. No wrapper layer to learn: every
  three.js class is available by its lower-camel-case name.
- **@react-three/drei** (v10): ready-made R3F helpers. We use `OrbitControls` (mouse
  camera), `Grid` (shader floor grid) and `Stats` (FPS panel) for now.
- **@types/three** (dev): three.js type definitions.

## Consequences

- `three` and `@types/three` must be kept on the same minor version; upgrade them together.
- R3F and drei pin a range of `three` versions; check their release notes before
  upgrading `three` on its own.
- drei is large, but Vite only bundles the helpers we import.
- Later, heavy scenes (many voxels) will use instanced or merged meshes; that is a
  technique inside three.js, not a new library.
