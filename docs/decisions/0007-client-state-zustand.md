# 0007: Client state with Zustand

Date: 2026-11-30 · Status: accepted

## Context

Some client state is written by code outside React and shown by React components. The
first case: `core/net.ts` owns the WebSocket and knows whether it is connected; the HUD
must show it. Later: other players' positions, chat, who is speaking.

## Decision

- **Zustand 5** for shared client state. A store is created with `create()` and lives
  outside React:
  - components read one slice with a hook: `useNetStore((s) => s.status)`, and re-render
    only when that slice changes;
  - plain code writes with `useNetStore.setState({...})`, no component or provider needed.
- **One store per owner.** Core has `useNetStore` (connection state, in `core/store.ts`).
  A feature keeps its own store in its folder (e.g. `features/debug/store.ts`) and never
  writes to another feature's store (rule 1).
- Local UI state that only one component needs (e.g. `StatusPanel`'s health result)
  stays in `useState`.

Alternatives: React Context needs a provider and re-renders every consumer on any change;
Redux Toolkit is far more code and concepts for the same thing.

## Consequences

- New shared state = a small `create()` call; no providers to add to the tree.
- Stores are module-level singletons, so per-frame data (60× a second) can be written
  without React re-rendering, and read in R3F's `useFrame` with `getState()` later.
