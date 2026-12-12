# world (client)

What a Space looks like. For now every Space is the starter plaza (docs/art-style.md,
"World and environment kits"). Looks only: you can walk through the props.

- `SceneLayer` (`WorldScene`): waits until core's `useSpaceStore` has a Space, then draws
  the plaza, sized to it.
- `Ground.tsx`: grass with soil sides, sand paths and a sand square in the middle.
- `Props.tsx`: lamp posts and benches from simple shapes, drawn with instancing.
- `layout.ts`: where everything stands, worked out from the Space's size.
- `catalog.ts`: reads `public/assets/plaza/catalog.json`. Its models are drawn around the
  edges by core's `ToonModel`, taking turns.

## Adding a model

1. Put `tree.glb` (and the pack's licence) in `apps/client/public/assets/plaza/`.
2. Add to `pieces` in `catalog.json`:
   `{ "id": "plaza_tree", "file": "tree.glb", "gridSize": [2, 2], "colorSlots": [], "phase": 1 }`
3. Reload.

## Realtime messages

None.
