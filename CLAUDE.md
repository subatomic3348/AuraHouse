# AuraHouse
 
A persistent, browser-based cartoon 3D world (toon-shaded, Clash of Clans-like look, raised
follow camera). People have avatars, join or create orgs (public / unlisted / gated), build
Spaces (offices, rooms, personal rooms), talk by proximity voice/video, and build together
with grid-snapped kit pieces. Full design: `docs/architecture.md` (read it when a task
touches a part you haven't seen yet; it is the source of truth). Art rules:
`docs/art-style.md` (read it before any visual work).
 
## Current phase
 
**Phase 2: Orgs and gates.** Create an org, invite links, roles, public / unlisted / gated
visibility, org-owned Spaces, a personal room per user, and portals between Spaces.
 
Done when: a non-member cannot load or even list a gated Space. The API, the realtime join
and the Space list all answer as if it does not exist (404 / not in the list).
 
- Build only: `space`, `org`, `membership`, `invite`, `portal` features, `permissions.ts`,
  many Rooms (one per active Space), the org UI, and the office kit visuals.
- Do not build voice/video/LiveKit/Redis (Phase 3), kit building (Phase 4), the avatar
  customiser or emotes (Phase 5), or anything from v2 (Colyseus, Rapier, Studio).
- OAuth (Google) is allowed only as the last Phase 2 task, if time allows.
- When a phase ends, update this section.
 
Suggested task order (one at a time, each one runnable and testable):
 
1. `Space` table + `RoomManager`: Spaces come from Postgres, one `Room` per active Space,
   client joins with `space:join { spaceId }`. Replaces Phase 1's hard-coded Space.
2. `Org` and `Membership` tables (roles OWNER / ADMIN / MEMBER / GUEST) + create-org API.
3. `canAccessSpace(user, space)` in `packages/shared/src/permissions.ts`, with tests for
   every role × visibility case before any route uses it.
4. Visibility: public / unlisted / gated on orgs, applied to org pages and Space lists.
5. Invite links: create, accept, expiry, max uses, role given.
6. Realtime join checks `canAccessSpace`; removing a member kicks them from the Room.
7. Personal room: created on sign-up, owner-only by default.
8. Portals: a doorframe object in a Space that switches you to another Space (access
   checked on the target).
9. Org UI (HUD + pages): my orgs, create org, members and roles, invites, Space list.
10. Office kit visuals (see `docs/art-style.md`, World and environment kits).
11. Optional: Google OAuth.
 
## Phase 2 rules
 
Data
- New Prisma models: `Space`, `Org`, `Membership`, `Invite`, `Portal`. Every schema change is
  a migration; never edit the database by hand.
- `Space` has `ownerType` (USER or ORG), bounds and a spawn point. A personal room is a
  Space owned by a user.
 
Access
- `canAccessSpace` is the only place that decides. Routes, the realtime join and (later)
  voice tokens call it; none re-implement it.
- Gated org or Space + non-member = **404 at every layer**, never 403. Unlisted = reachable
  by link but never listed. Public = listed and open.
- Roles: OWNER (everything, one per org), ADMIN (members, invites, Spaces), MEMBER (enter,
  chat), GUEST (enter only the Spaces they were invited to).
- Changes to membership take effect immediately: the server removes the user from any Room
  they can no longer access.
 
Invites
- Invite token is random (at least 128 bits) and stored only as a hash. It has an expiry,
  a max-use count and the role it gives.
- Never log invite tokens.
 
Portals
- A portal lives in its Space's data (position, target Space). Walking into it sends
  `portal:enter`; the server checks access to the target, then moves you to that Room.
- A portal to a Space you cannot access looks like a closed door; it never reveals the
  target's name.
 
## Realtime and chat rules (from Phase 1, still apply)
 
- Email + password with bcrypt; JWT in an httpOnly cookie, read by the `/rt` handshake.
  Never log passwords, hashes or tokens.
- Client sends position + rotation ~15 times a second, only when moved. Server checks bounds
  and walk speed, stores it in memory in the Space's `Room`, snaps back rejected moves.
- Server ticks every 50 ms (20 Hz) and sends each client one snapshot of others who changed.
- Remote avatars drawn ~100 ms in the past with interpolation; own avatar predicted.
- Movement is relative to the camera's current 90° turn; the server never sees the camera.
- Tick rate, send rate, interpolation delay and walk speed live in `config.ts` / shared
  constants, never as magic numbers.
- `chat:send` is validated and rate-limited, broadcast as `chat:message`. Chat is still not
  stored in the database.
 
## Art rules (summary; details in `docs/art-style.md`)
 
- Follow camera: perspective, FOV 30°, pitch 50° (drag tilts 15–70°, springs back), Q/E
  turns in 90° steps, zoom 9–35 m.
- All materials are `MeshToonMaterial` with the one shared 3-step gradient map, plus
  inverted-hull outlines in `#221A2E`. Colours only from the palette.
- 1 unit = 1 metre; models are `.glb` in `apps/client/public/assets/<kit>/` + `catalog.json`.
- Phase 2 visuals: office kit, portals as glowing doorframes in the org's accent colour,
  org UI in the chunky panel style. Avatars stay as the Phase 1 placeholder.
 
## Testing
 
- Test every realtime change with two browser windows (one normal, one private) logged in
  as different users.
- For access rules, test with three users: an org member, a non-member, and a guest.
  The non-member must get 404 / nothing for every gated thing.
- Test visuals on a phone browser too (target 60 fps on a mid-range phone).
 
## Done phases
 
- Phase 0: monorepo, Fastify + `/api/health`, Vite + React client, Postgres + Prisma `User`
  table, feature registries, `/rt` gateway with `debug:ping`/`debug:pong` (kept as dev tool).
- Phase 1: auth, avatar, movement with snapshots + interpolation + prediction, chat, cartoon
  3D visual pass (camera, toon avatar placeholder, starter plaza, name tags, chat bubbles).
 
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
  core/                  api client, net client, store, feature host, look/ (toon + palette)
  features/<name>/       SceneLayer (3D), HudLayer (2D UI), message handlers
  features/index.ts      registry of enabled client features
apps/client/public/assets/<kit>/   .glb models + catalog.json
apps/server/src/
  core/                  HTTP app, realtime gateway, Room, RoomManager, auth, db, event bus, config.ts
  features/<name>/       http routes + realtime handlers + hooks
  features/index.ts      registry of enabled server features
apps/server/prisma/schema.prisma
packages/protocol/src/<name>.ts   Zod schemas for each feature's messages
packages/shared/src/permissions.ts  the single source of access rules
docs/architecture.md     full design
docs/art-style.md        art style guide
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
11. Visuals: only palette colours, only the shared toon material + outline, no
    `MeshStandardMaterial`, no post-processing until Phase 5.
 
Gated orgs return **404, not 403**, to non-members, at every layer.
 
## Channels
 
- HTTP `/api/...` for anything that should survive a restart.
- WebSocket `/rt` for anything others in the same Space must see within ~100 ms.
- LiveKit (Phase 3) for mic, camera, screen share. Media never goes through our server.
- In the base app, HTTP and WebSocket run in one Node process on one port.
 
## Commands
 
- `pnpm dev`: start client and server
- `pnpm typecheck`: TypeScript check for all packages (must pass before every commit)
- `pnpm lint`: lint
- `docker compose up -d`: start Postgres
- `pnpm --filter server prisma migrate dev`: apply schema changes
 
(Keep this list in sync when scripts change.)
 