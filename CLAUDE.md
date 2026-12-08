# AuraHouse

A persistent, browser-based 3D voxel world. People have avatars, join or create orgs
(public / unlisted / gated), build Spaces (offices, rooms, personal rooms), talk by
proximity voice/video, and build together. Full design: `docs/architecture.md`
(read it when a task touches a part you haven't seen yet; it is the source of truth).

## Current phase

**Phase 2: Orgs and gates.** Create org, invite links, roles, public/unlisted/gated
visibility, org-owned Spaces, personal room, portals between Spaces. OAuth (Google/GitHub)
joins email + password here. (`docs/architecture.md` sections 2 and 4.4.)

Done when: a non-member cannot load or even list a gated Space.

- Not planned task by task yet: agree on the first task before building.
- The hard-coded Lobby lookup in `presence` gives way to a `spaceId` + `canAccessSpace()`;
  "newest tab wins" must then check every Room, not only the one being joined.
- Do not build voice/video/Redis (Phase 3), voxel building (Phase 4), the Phase 5 extras
  (emotes, status, notifications, moderation) or anything from v2 (Colyseus, Rapier, Studio).
- Art style: **true voxels**. Everything (avatars included) is built from axis-aligned
  boxes with flat colours, Minecraft-like, on the 1 m voxel grid where it makes sense.
- When a phase ends, update this section.

Phase 0 (done): monorepo, Fastify + `/api/debug/health`, Vite + React client, Postgres + Prisma
`User` table, 3D test scene, feature registries, `/rt` WebSocket gateway with
`debug:ping`/`debug:pong`. The `debug` feature stays as a dev tool.

Phase 1 (done, 2026-12-09): email + password auth with a cookie JWT (also on `/rt`), voxel
avatars with editable name and colours, one seeded Lobby Space, WASD movement with client
prediction + server checks, 20 Hz snapshots with interpolation, one avatar per user (newest
tab wins), reconnects that restore your pose, a ping/pong heartbeat against ghost avatars,
and text chat with speech bubbles. Choices summed up in `docs/decisions/0010-auth-and-netcode.md`;
explained in `docs/guide/phase-1-quiz-explained.pdf`.

## Rules from Phase 1 (still apply)

Auth

- Email + password, hashed with bcrypt. JWT in an httpOnly cookie; no tokens in
  localStorage. OAuth arrives in Phase 2 (with refresh tokens, see ADR 0009).
- The WebSocket handshake on `/rt` reads the same cookie. No valid user = connection refused.
- Never log passwords, hashes or tokens.

Realtime loop (see `docs/architecture.md` section 4.2)

- Client sends position + rotation about 15 times a second, only when it moved.
- Server checks it (inside Space bounds, not faster than walking speed) and stores it in
  memory in that Space's `Room`. Rejected moves snap the client back.
- Server ticks every 50 ms (20 Hz) and sends each client one snapshot of others who changed.
- Client draws remote avatars ~100 ms in the past, interpolating between snapshots.
- Your own avatar moves instantly (client-side prediction); the server only corrects.
- Tick rate, send rate, interpolation delay and walk speed live in `config.ts` / shared
  constants, never as magic numbers.
- Dropped connections: the client reconnects with backoff and rejoins; the server pings
  every socket (`RT_HEARTBEAT_SECONDS`) and drops silent ones, and restores a returning
  user's last accepted pose (`MOVE_RESTORE_SECONDS`). Never trust a pose the client
  proposes for itself.

Chat

- `chat:send` is validated (length limit, trimmed, not empty) and rate-limited per user,
  then broadcast to the Room as `chat:message` with sender id and server timestamp.
- Chat is not stored in the database (yet).

Testing

- Test every realtime change with two browser windows (one normal, one private) logged
  in as different users.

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
- `pnpm --filter server db:seed`: create (or update) the Lobby Space; safe to run again
- `pnpm --filter server db:studio`: browse and edit the database in the browser

(Keep this list in sync when scripts change.)
