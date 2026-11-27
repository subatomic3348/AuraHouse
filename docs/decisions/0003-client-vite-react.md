# 0003: Client build tool, React, and dev proxy

Date: 2026-11-28 · Status: accepted

## Context

The browser app needs a dev server with fast reloads, a UI library, and a way to reach
the Fastify server's `/api` (HTTP) and `/rt` (WebSocket) routes while developing.

## Decision

- **Vite 8** as dev server and bundler. It serves files straight from `src/` with
  instant reloads and builds a production bundle with `vite build`. One config file.
- **React 19** (+ `@vitejs/plugin-react` for JSX and fast refresh). React Three Fiber,
  which we use for the 3D scene, is built on React, so the UI and the scene share one model.
- **Dev proxy instead of CORS.** The browser only talks to `localhost:5173`; Vite forwards
  `/api/*` and `/rt` (with WebSocket upgrades) to the server. Production will serve both
  from one origin too, so the client code always uses relative URLs like `/api/health`.
- **`SERVER_URL` in `apps/client/.env`** (default `http://127.0.0.1:3000`) says where the
  proxy points. It has no `VITE_` prefix, so it is read only by `vite.config.ts` in Node
  and never ends up in the browser bundle.
- **Two tsconfigs.** `tsconfig.json` checks browser code (`src/`, DOM types);
  `tsconfig.node.json` checks `vite.config.ts` (Node types). Node globals like `process`
  then can't sneak into browser code.

## Consequences

- `pnpm dev` starts client and server together (root script runs every package's `dev`).
- Changing the server port means updating `SERVER_URL` too.
- esbuild's install script is not approved (`pnpm approve-builds`); Vite 8 bundles with
  Rolldown, so this is fine for now.
