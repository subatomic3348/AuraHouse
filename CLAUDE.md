# AuraHouse

A persistent, browser-based 3D voxel world. People have avatars, join or create orgs
(public / unlisted / gated), build Spaces (offices, rooms, personal rooms), talk by
proximity voice/video, and build together. Full design: `docs/architecture.md`
(read it when a task touches a part you haven't seen yet; it is the source of truth).

## Current phase

**Phase 0: Foundations.** Monorepo, dev tooling, a 3D test scene, a `/api/debug/health` route,
Postgres + Prisma, and a WebSocket ping. Nothing else yet.

- Do not build login, avatars, movement, orgs, voice, building or anything from v2
  (games, Creator Studio, Colyseus, Rapier) until the phase says so.
- When a phase ends, update this section.

## How to work with me

I am learning this stack while building it, so understanding beats speed.

- Do one small task at a time. Stop when it runs, and tell me how to check it myself.
- Explain new concepts and each new file briefly as you go, in plain language.
- Before a task that touches several files, show a short plan and wait for my OK.
- Prefer simple, readable code over clever code. No new library without asking;
  if one is added, write a half-page note in `docs/decisions/`.
- Never commit for me unless I ask. Suggest a commit message when a step works.

## Stack

TypeScript everywhere · pnpm workspaces · Vite + React 19 + React Three Fiber + drei +
Zustand (client) · Fastify (HTTP) + own WebSocket layer on `ws` behind a `Room`
interface (realtime) · Zod (validation) · PostgreSQL + Prisma · Docker Compose locally.
Later phases: Redis (Phase 3), LiveKit (Phase 3), S3-compatible storage, one VPS for beta.

## Layout

```
apps/client/src/
  core/                  api client, net client, store, feature host
  features/<name>/       SceneLayer (3D), HudLayer (2D UI), message handlers
  features/index.ts      registry of enabled client features
apps/server/src/
  core/                  HTTP app, realtime gateway, Room, auth, db, event bus, config.ts
  features/<name>/       http routes + realtime handlers + hooks
  features/index.ts      registry of enabled server features
apps/server/prisma/schema.prisma
packages/protocol/src/<name>.ts   Zod schemas for each feature's messages
packages/shared/src/permissions.ts  the single source of access rules
docs/architecture.md     full design
docs/decisions/          one short note (ADR) per big decision
```

## Feature contract

- Server feature exports `{ name, http?, realtime?, hooks? }`. `http` registers routes
  under `/api/<name>`; `realtime` maps message types to handlers; `hooks` react to
  `room:join`, `room:leave`, `room:tick`.
- Client feature exports `{ name, SceneLayer?, HudLayer?, onMessage? }`. Every
  `SceneLayer` renders inside the 3D canvas, every `HudLayer` on top of it.
- Every message is named `<feature>:<action>` (e.g. `chat:send`) and is validated by its
  Zod schema on the server before any handler runs.
- Adding a feature = a protocol file + a server folder + a client folder + one line in
  each registry. It never means editing another feature's files.

## Rules (do not break these)

1. Features talk only through the event bus or the shared protocol, never by importing
   each other's internals.
2. Core never imports a feature. Features import core.
3. Access rules live only in `permissions.ts`. One `canAccessSpace(user, space)` is used
   by the API, the realtime join and voice tokens. Never re-implement it.
4. The server is the authority; the client only asks.
5. Validate every input on the server with Zod.
6. Per-frame state (positions, presence, who is speaking) stays in memory. Anything worth
   keeping goes through the HTTP API to Postgres.
7. Configuration goes in `.env` + `config.ts`, never hard-coded. Never commit `.env`.
8. A feature can be removed from the registry and the app still runs.
9. Each feature folder has a short `README.md`: what it does, which messages it owns.
10. A big choice (new library, new service) gets a half-page note in `docs/decisions/`.

Gated orgs return **404, not 403**, to non-members, at every layer.

## Channels

- HTTP `/api/...` for anything that should survive a restart.
- WebSocket `/rt` for anything others in the same Space must see within ~100 ms.
- LiveKit (Phase 3) for mic, camera, screen share. Media never goes through our server.
- In the base app, HTTP and WebSocket run in one Node process on one port.

## Commands

- `corepack enable`, `pnpm install`, `cp apps/server/.env.example apps/server/.env`,
  `cp apps/client/.env.example apps/client/.env`:
  one-time setup (Corepack installs the pinned pnpm)
- `pnpm dev`: start client and server
- `pnpm typecheck`: TypeScript check for all packages (must pass before every commit)
- `pnpm lint`: lint
- `pnpm format`: format every file with Prettier (`pnpm format:check` only reports)
- `docker compose up -d`: start Postgres (`docker compose stop` to stop it)
- `pnpm --filter server db:migrate`: apply migrations; after editing `schema.prisma`,
  add `--name <what-changed>` to create a new one
- `pnpm --filter server db:studio`: browse and edit the database in the browser

(Keep this list in sync when scripts change.)
