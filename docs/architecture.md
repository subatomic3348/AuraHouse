# AuraHouse — Architecture, Features & Build Roadmap

Nov 23, 2026 · @denji

## 1. Vision and core concepts

AuraHouse is a persistent, browser-based cartoon 3D world: toon-shaded, chunky low-poly, seen from a raised follow camera. Everyone has an avatar. People join or create orgs, and an org can be gated so non-members can neither enter nor see inside. Inside, people build offices and rooms, walk up to each other to talk by voice or video, and build things together.

The idea will keep growing, so the most important early decision is a shared vocabulary. Every future feature should attach to one of these nouns instead of inventing new ones.

| Concept | What it is | Example |
| --- | --- | --- |
| User | A real account (email/OAuth login) | you@mail.com |
| Avatar | A user's toon-shaded 3D character and its appearance | blue hoodie, cat ears |
| World | The public layer everyone lands in; holds the public plaza and org entrances | AuraHouse main world |
| Org | A group with members and roles; visibility is `public`, `unlisted` or `gated` | "Pixel Studio" |
| Membership | A User's role in an Org: `owner`, `admin`, `member`, `guest` | you = admin of Pixel Studio |
| Space | One explorable 3D map. Belongs to the World, an Org or a User (personal room). It is the unit of realtime sync | Pixel Studio HQ |
| Zone | An area inside a Space with rules: private room, meeting room, stage, quiet area, listening room | "Room 2" with a door only admins open |
| Object | Anything placed in a Space: kit pieces (floors, walls, furniture), whiteboards, screens, portals | a whiteboard on the wall |
| Session | A live connection of one Avatar inside one Space | you, now, at (12, 0, 5) |
| Experience (v2) | A game or interactive activity built in the Creator Studio and published by a User or Org | "Moto Race" by Pixel Studio |
| Instance (v2) | One running copy of an Experience with its own players, separate from social Spaces | Race #42, 8 riders |

Three rules come from this model and hold for every feature:

1. **Space (or a game Instance) is the unit of everything live.** Positions, chat, voice and building edits are always scoped to one Space.
2. **Permissions are decided on the server, per Space and per Zone, from Membership.** The client is never trusted to hide gated content.
3. **Persistent things live in the database; moving things live in memory.** Avatar positions are never written to the database every frame.

## 2. Feature map

Build v1 (the social world) in five phases, then v2 (the creator platform, section 7) in three more. Each phase ends with something people can use, and nothing in a later phase needs a rewrite of an earlier one. Start Phase 1 from the folder layout and contract in section 6.

| Phase | Features | Done when |
| --- | --- | --- |
| 1. Walk together | Login, avatar, one Space, WASD movement, see others move in real time, text chat in the Space | Two browsers see each other walk and chat |
| 2. Orgs and gates | Create org, invite links, roles, public/unlisted/gated visibility, org-owned Spaces, personal room, portals between Spaces | A non-member cannot load or even list a gated Space |
| 3. Talk | Proximity voice (louder when closer), video bubbles, private Zones (only people in the room hear each other), mute/deafen, screen share, Aura listening rooms | Walking into a room switches you into that room's call |
| 4. Build | Kit building: place catalog pieces on a 1 m grid, rotate in 90° steps, recolour from the palette, undo, build permissions per role, Space templates (office, café, classroom) | Two people edit the same room and see each other's pieces instantly |
| 5. Live together | Avatar customiser, emotes, status ("focusing"), presence list per org, notifications, mobile-friendly controls, moderation (kick, ban, report) | 20 friends use it daily for a week |
| 6. Built-in games (v2) | 2–3 first-party Experiences (race, tag/shooter, obstacle course) on the internal game API; portals from Spaces into Instances; physics; leaderboards | Friends race each other with no noticeable lag |
| 7. Creator Studio: build + rules (v2) | Visual builder, When → If → Do rule blocks, templates, instant Play, drafts vs published, history and undo | A non-coder publishes a working obstacle course |
| 8. Agent + code (v2) | In-studio AI agent using the studio's own tools, TypeScript code editor on the sandboxed SDK, creator credits, asset uploads with moderation | "Make a 3-lap bike race" produces an editable, playable game |

**Parking lot (ideas to keep but not build yet):** shared whiteboards and docs inside rooms, embedded screens/web apps, calendar-linked meeting rooms, events and stages for 100+ people, NPC or AI assistants in rooms, a marketplace for creator assets and Experiences, Space analytics for org owners, a desktop app. Each of these becomes its own feature module (section 6), so adding one later does not touch the others.

## 3. Tech stack

One language everywhere (TypeScript) so the client, server and the messages between them share the same types. Assumed: a web app first, since a browser link is the easiest way to get people into a world; mobile can come later as a wrapper.

| Layer | Choice | Why this and not something else |
| --- | --- | --- |
| Language | TypeScript | Shared types between client and server catch most protocol bugs at compile time |
| Monorepo | pnpm workspaces | `apps/client`, `apps/server`, `packages/shared` in one repo; one install, one place to change a message type |
| 3D rendering | Three.js via React Three Fiber + drei | Three.js is the standard WebGL library; R3F lets you write the 3D scene as React components, same as the UI |
| UI state | React 19 + Zustand | Zustand is a tiny global store the 3D scene and the HUD both read from |
| Build tool | Vite | Fast dev server, simple config |
| HTTP API | Fastify | Fast, typed, plugin system that matches our feature-module design |
| Realtime | Own WebSocket layer on `ws`, behind a `Room` interface | Small enough to read end to end while you learn. [Colyseus](https://colyseus.io) (now 0.18, which added client prediction and lag compensation) is the upgrade path if you outgrow it; the `Room` interface keeps that swap contained |
| Validation | Zod | Every message and request body is checked on the server; the same schema gives TypeScript types |
| Database | PostgreSQL + Prisma | Relational data (users, orgs, memberships, permissions) fits SQL; Prisma gives typed queries and migrations |
| Cache / pub-sub | Redis (from Phase 3) | Presence across several server processes, rate limits, sessions |
| Voice / video | LiveKit (open-source WebRTC SFU) | Proven for proximity audio in virtual offices; self-host in Docker or use LiveKit Cloud. You never write raw WebRTC |
| Auth | Email + password (bcrypt) and JWT to start; add OAuth (Google/GitHub) in Phase 2 | Simple and understandable; swap for a provider later if wanted |
| File storage | S3-compatible (Cloudflare R2 / MinIO locally) | Avatar textures, uploaded furniture, Space snapshots |
| Hosting | Docker Compose locally; one VPS (e.g. Hetzner) for beta; Fly.io/Kubernetes only when needed | Cheap and simple until there are real users |

**Why not Unity or Godot?** They are great engines, but a browser link with no install wins for a social product, and web UI (orgs, settings, invites) is far easier in React. Revisit only if you need console-grade graphics.

## 4. System architecture

The browser talks to three things over three separate channels: HTTP for anything saved, a WebSocket for anything live in a Space, and LiveKit for audio and video. In the base app, the HTTP API and the realtime server run in one Node process on one port; they split into separate services only when load demands it.

&#91;embedded content: AuraHouse system architecture · 3 channels, 1 permission check\]

Every request, socket join and voice token passes through the same Permissions module; the API also signs LiveKit tokens with a shared secret, so LiveKit never needs to call us.

### 4.1 Which channel carries what

| Channel | Carries | Rule of thumb |
| --- | --- | --- |
| HTTP (REST, `/api/...`) | Login, orgs, invites, Space list, saving builds, voice tokens | Anything you would want to still exist after a restart |
| WebSocket (`/rt`) | Join/leave Space, movement, chat, emotes, live build edits | Anything other people in the same Space must see within \~100 ms |
| LiveKit (WebRTC) | Microphone, camera, screen share | Media never goes through our server |

### 4.2 The realtime loop

1. The client sends its position and rotation about 15 times a second (only when it moved).
2. The server checks it (within Space bounds, not moving faster than walking speed) and stores it in memory in that Space's `Room`.
3. Twenty times a second (a "tick" every 50 ms) the server sends each client one snapshot of everyone else who changed.
4. The client draws remote avatars about 100 ms in the past and smoothly interpolates between snapshots, so movement looks smooth even with jitter.
5. Your own avatar moves instantly on your screen (client-side prediction); the server only corrects you if you cheat or glitch.

When Spaces get big (100+ people), add **interest management**: the server only sends you players within a radius or in the same Zone.

### 4.3 Voice and video

- The client asks the API for a LiveKit token: `POST /api/media/token {spaceId, zoneId?}`.
- The API checks membership and Zone rules and only then signs a token for the LiveKit room named `space:<id>` or `space:<id>:zone:<id>`. No token means no way in, even with a hacked client.
- **Open areas:** everyone in the Space shares one LiveKit room. Each client subscribes only to people within \~15 m and sets volume by distance with Web Audio, which is the same technique as [LiveKit's spatial audio demo](https://livekit.com/blog/tutorial-using-webrtc-react-webaudio-to-create-spatial-audio).
- **Private Zones (rooms):** walking through a door switches you to that Zone's LiveKit room, so people outside cannot hear at all; this is enforced by the token, not by volume.

### 4.4 How "gated" is actually enforced

A gated org must be invisible to non-members at every layer, not just hidden in the UI.

1. **API:** list and read endpoints filter by membership in the database query. A non-member gets `404`, not `403`, so they cannot even confirm the org exists.
2. **Realtime:** `join` for a Space checks membership before the socket is added to the Room; snapshots are only sent to sockets in that Room.
3. **Media:** LiveKit tokens are only signed after the same check.
4. **Assets:** private files are served via short-lived signed URLs.
5. **One function decides:** `canAccessSpace(user, space)` lives in `packages/shared` + server `permissions` module and every layer calls it. Never re-implement the rule in two places.

### 4.5 Building edits

A Space's build is a list of **placed objects**: kit pieces from `catalog.json`, each on the 1 m grid with a 90° rotation and palette colours. A build action is sent as an operation (`place catalogId at (x,y,z) rot 90`, `remove objectId`). The server checks the build permission, applies it to the Space's in-memory object list, gives it a sequence number and broadcasts it. Changes are saved as `PlacedObject` rows every few seconds and when the Space empties. Later, for rich co-editing such as whiteboards, use a CRDT library (Yjs) inside that one feature.

## 5. Data model

Eight tables carry Phases 1–4; they will live in `apps/server/prisma/schema.prisma`. Everything an org owns hangs off `Org`, and every live thing hangs off `Space`.

| Table | Key columns | Notes |
| --- | --- | --- |
| `User` | id, email, passwordHash, displayName, createdAt | One per real person |
| `Avatar` | userId (1:1), appearance (JSON) | JSON so the customiser can grow without migrations |
| `Org` | id, slug, name, visibility (`PUBLIC`/`UNLISTED`/`GATED`), ownerId | Gated = invisible to non-members |
| `Membership` | userId, orgId, role (`OWNER`/`ADMIN`/`MEMBER`/`GUEST`) | Unique on (userId, orgId) |
| `Invite` | orgId, code, role, expiresAt, maxUses, uses | Invite links |
| `Space` | id, name, ownerType (`WORLD`/`ORG`/`USER`), orgId?, userId?, visibility, spawn point, size | One 3D map |
| `Zone` | spaceId, name, kind (`ROOM`/`MEETING`/`STAGE`/`QUIET`), bounds (box), minRole | Private rooms and call areas |
| `PlacedObject` | id, spaceId, catalogId, x, y, z (grid position), rotation (0/90/180/270), colorSlots (palette ids), placedBy (userId) | One kit piece placed in a Space; catalogId comes from `catalog.json` |

Not in the database on purpose: avatar positions, who is online, and who is speaking. Those live in server memory (and later Redis).

## 6. How to grow it without making a mess

Every feature is a self-contained **module** with three parts that share a name. Adding a feature means adding a folder and one line in a registry. It never means editing another feature's files.

```
aurahouse/
  packages/shared/src/
    protocol/<feature>.ts     ← Zod schemas for this feature's messages
    permissions.ts            ← the single source of access rules
  apps/server/src/
    core/                     ← HTTP app, realtime gateway, Room, auth, db, event bus
    features/<feature>/       ← http routes + realtime handlers + hooks
    features/index.ts         ← registry: the list of enabled server features
  apps/client/src/
    core/                     ← api client, net client, store, feature host
    features/<feature>/       ← SceneLayer (3D), HudLayer (2D UI), message handlers
    features/index.ts         ← registry: the list of enabled client features
  docs/decisions/             ← one short note per big decision (ADR)
```

### The contract

- A **server feature** exports `{ name, http?, realtime?, hooks? }`. `http` registers routes under `/api/<name>`. `realtime` maps message types such as `chat:send` to handlers. `hooks` react to `room:join`, `room:leave` and `room:tick`.
- A **client feature** exports `{ name, SceneLayer?, HudLayer?, onMessage? }`. The app renders every `SceneLayer` inside the 3D canvas and every `HudLayer` on top of it.
- Every message is named `<feature>:<action>` and validated by its Zod schema on the server before any handler runs.

### Ten rules

1. Features talk to each other only through the event bus or shared protocol, never by importing each other's internals.
2. Core never imports a feature. Features import core.
3. Access rules live only in `permissions.ts`.
4. The server is the authority; the client only asks.
5. Validate every input on the server with Zod.
6. Anything per-frame stays in memory; anything worth keeping goes through the HTTP API to Postgres.
7. New configuration goes in `.env` and `config.ts`, never hard-coded.
8. A feature can be turned off by removing it from the registry, and the app still runs.
9. Each feature folder has a short `README.md` saying what it does and which messages it owns.
10. A big choice (new library, new service) gets a half-page note in `docs/decisions/`.

**Example:** adding emotes means `protocol/emote.ts` (schema for `emote:play`), `server/features/emote/` (validate, broadcast to the Room), `client/features/emote/` (button in `HudLayer`, animation in `SceneLayer`), and one line in each registry.

## 7. Creator Studio and games (v2)

In v2, anyone can build games and interactive things inside AuraHouse — races, motorcycle rides, shooting arenas, real-life or fantasy sims — through a Creator Studio. They can place things, set rules, write code, or ask an AI agent. v1 does not build any of this, but it must leave room for it: keep the Space/Instance split and the feature-module structure.

### 7.1 Experiences and Instances

Social Spaces stay calm: walking, chat, voice. A game is an **Experience** that someone publishes; playing it starts an **Instance** with its own players. You walk through a portal in a Space, play the race in an Instance, and return to the Space when it ends.

- A laggy shooter never slows down the office next door.
- Instances can run on different servers, at a higher tick rate, and shut down when empty.
- Experiences follow the same visibility rules as everything else: an org's gated Experience is invisible to non-members.

### 7.2 The studio in four layers

| Layer | For | What they do |
| --- | --- | --- |
| 1. Build | Everyone | Place blocks, furniture, vehicles, spawn points and checkpoints; drag, rotate, set properties (speed, colour, health) |
| 2. Rules | Most creators | Visual "When → If → Do" blocks. When a player touches the finish line, if they have done 3 laps, do show "Winner!" and give 10 points |
| 3. Code | Advanced creators | A TypeScript editor inside the studio, using the AuraHouse SDK, for anything the blocks can't express |
| 4. Agent | Everyone, across all layers | "Make a 3-lap motorcycle race around this park" → places the track, adds rules, writes code if needed |

Around the four layers: an instant **Play** button to test in the browser, **drafts vs published** versions, **history and undo** on every change (agent changes included), and **templates** (race, obstacle course, arena, quiz room) to start from.

### 7.3 The key rule: one format underneath

All four layers produce the same thing: a game definition (objects and rules as data) plus optional scripts, run by one sandboxed runtime.

- Rules made with blocks are data the runtime understands; code calls the same SDK the rules use.
- The agent has no special powers. It edits a game through the same studio tools a person uses: `placeObject`, `addRule`, `writeScript`, `playtest`.
- So whatever the agent makes can be opened and edited as normal blocks or code, and creators learn by reading what it made.

### 7.4 Running creators' games safely

Creators' rules and code run on your servers and on other people's devices, so they are never trusted.

- **Server scripts** (scores, winners, game state) run in an isolated JavaScript sandbox (`isolated-vm`, or QuickJS compiled to WASM) with hard limits on CPU time, memory and messages per second.
- **Client scripts** (effects, game UI) run in a sandboxed iframe or Web Worker.
- Scripts reach the world only through the SDK: no database, file or network access.
- Every Experience has a kill switch, so moderators can stop a broken or abusive game instantly.

### 7.5 Netcode for fast games

Walking needs 20 Hz snapshots and smoothing; racing and shooting need more.

- **Physics:** Rapier (WASM) runs the same simulation in the browser and on the server, so vehicles, collisions and bullets behave identically.
- **Prediction and reconciliation:** your bike reacts instantly; the server corrects small differences.
- **Lag compensation:** when you shoot, the server rewinds other players to where you saw them, so hits feel fair.
- **Tick and size:** 30–60 Hz and compact binary messages instead of JSON.
- **Engine choice:** [Colyseus 0.18](https://tech-insider.org/colyseus-cloud-setup-2026/) added built-in client prediction and lag compensation, so use it for game Instances; social Spaces can keep the simple WebSocket layer. The `Room` interface keeps both behind one shape.

### 7.6 The AI agent

- Runs on an LLM API (for example Claude) with tool use; its tools are only the studio tools above.
- Every change it makes is a normal, undoable history entry.
- Each request costs money: give creators credits or limits from day one. This is also a natural paid feature.
- Its output is moderated like any creator's.

### 7.7 Assets and content safety

- Uploads (glTF models, sounds, textures) go to object storage with size limits, automatic checks and a report button.
- Each Experience has a content rating (a shooter might be 13+), set by the creator and checked by moderation.
- Publishing to everyone needs a verified creator account; org-only publishing does not.

### 7.8 Build order

Phase 6 builds 2–3 games yourself using the internal game API, because real games show what the SDK needs. Phase 7 opens the builder and rule blocks; the Phase 4 building tools become layer 1. Phase 8 adds the agent and then the code editor, since most creators will use the agent long before they write code.

## 8. Scaling, security and operations

One Node process handles a few hundred concurrent users; that is enough for the whole beta. Scale in this order, only when a number tells you to.

| Stage | Trigger | Change |
| --- | --- | --- |
| 1 | Up to \~300 online | One VPS: Node + Postgres + LiveKit in Docker Compose behind Caddy (HTTPS) |
| 2 | CPU on the Node process > 70% | Split realtime into its own process; route each Space to one process ("sticky by spaceId"); Redis for presence |
| 3 | Voice quality drops | Move LiveKit to its own machine or LiveKit Cloud |
| 4 | 100+ in one Space | Interest management (send only nearby players) and binary messages instead of JSON |
| 5 | Many regions | Realtime servers per region; Postgres stays central |

**Security checklist:** HTTPS everywhere; passwords hashed with bcrypt; JWT short-lived with a refresh token in an httpOnly cookie; Zod on every input; rate limits on login, chat and build ops; server-side speed and bounds checks on movement; signed, short-lived URLs for private files; LiveKit tokens scoped to one room and expiring in minutes; moderation tools before public launch.

**Operations:** structured logs (pino, built into Fastify) with `userId` and `spaceId` on every line; a `/health` endpoint; error tracking (Sentry) from Phase 2; nightly Postgres backups; a `docker compose up` that starts everything locally, so a fresh laptop is running in 10 minutes.

## 9. What to learn, in order

Learn each topic just before the phase that needs it, not all up front. The last column is the real test: if you can do that, you can debug that layer yourself.

| # | Topic | Learn | You know it when you can… | When |
| --- | --- | --- | --- | --- |
| 1 | Git + terminal | branches, commits, diff, revert, npm/pnpm scripts | undo a bad change and explain what `pnpm dev` runs | Before Phase 1 |
| 2 | JavaScript → TypeScript | async/await, promises, modules, types, generics, narrowing | read a TS error and know which type is wrong | Before Phase 1 |
| 3 | How the web works | HTTP methods/status codes, JSON, CORS, cookies, DevTools Network tab | find a failing request in DevTools and say why it failed | Before Phase 1 |
| 4 | React | components, props, state, effects, context, Zustand | explain why a component re-rendered | Phase 1 |
| 5 | 3D basics + Three.js | scene/camera/renderer, meshes, materials, lights, vectors, quaternions, the render loop | move a camera to follow a character and explain the maths | Phase 1 |
| 6 | React Three Fiber + drei | `<Canvas>`, `useFrame`, refs, instanced meshes, performance monitor | find what drops the frame rate below 60 FPS | Phase 1 |
| 7 | Node.js + Fastify | event loop, routes, plugins, hooks, env config, logging | trace a request from route to database and back in the logs | Phase 1 |
| 8 | WebSockets + networking for games | message framing, ticks, snapshots, interpolation, client prediction, latency/jitter | explain why a remote avatar stutters and which number to change | Phase 1 |
| 9 | SQL + PostgreSQL + Prisma | tables, keys, joins, indexes, transactions, migrations | write the "orgs I'm a member of" query by hand | Phase 2 |
| 10 | Auth and security | hashing, JWT, cookies, sessions, OWASP Top 10, RBAC | explain exactly how a non-member is stopped from seeing a gated org | Phase 2 |
| 11 | WebRTC + LiveKit | SFU vs P2P, ICE/STUN/TURN, tracks, rooms, tokens, Web Audio API | say why someone can't hear another person: token, mic permission, subscription or TURN | Phase 3 |
| 12 | Kit building | glTF loading, raycasting to the grid, instanced meshes, undo stacks | place 100 chairs at one draw call and undo the last placement | Phase 4 |
| 13 | Docker + Linux + deployment | images, compose, volumes, ports, reverse proxy (Caddy), DNS, TLS | deploy to a fresh VPS and read the logs when it fails | Phase 4 |
| 14 | System design | caching, pub/sub, horizontal scaling, sticky sessions, observability | sketch stage 2 of the scaling table and justify it | Phase 5 |

**For v2 (after the private beta), add:**

| # | Topic | Learn | You know it when you can… | When |
| --- | --- | --- | --- | --- |
| 15 | Game physics | rigid bodies, colliders, vehicles, raycasts, fixed timestep (Rapier) | explain why a car jitters at 144 Hz but not at 60 Hz | Phase 6 |
| 16 | Fast-game netcode | prediction, reconciliation, lag compensation, binary protocols, Colyseus | explain why a hit missed on your screen but counted on the server | Phase 6 |
| 17 | Sandboxing untrusted code | isolated-vm / QuickJS, iframe and Worker sandboxes, resource limits | show how a creator's infinite loop is stopped without crashing the server | Phase 7 |
| 18 | Editor and visual-scripting UX | gizmos, undo stacks, block editors, data-driven rules | add a new rule block without touching the runtime | Phase 7 |
| 19 | LLM agents | tool use, prompt design, evaluation, cost control | explain why the agent made a wrong edit and fix its tool or prompt | Phase 8 |

**Good starting sources:** the official docs for each tool (TypeScript Handbook, react.dev, threejs.org manual, R3F docs, Fastify docs, Prisma docs, LiveKit docs); Bruno Simon's Three.js Journey course for 3D; Gabriel Gambetta's "Fast-Paced Multiplayer" articles and Valve's "Source Multiplayer Networking" page for netcode; Mozilla MDN for HTTP, WebSockets and Web Audio. Search for these by name; they are long-standing references.

## 10. Timeline

About 14 months to a private beta if you build alone, part-time, and learn along the way. There is no rush, so the plan favours understanding over speed. Phase 0 is mostly learning (topics 1–8) while getting the base app running and reading every file in it.

&#91;embedded content: AuraHouse build timeline · 6 phases to private beta\]

Each phase ends only when its "Done when" line in section 2 is true. Expect any one phase to run 50% over; that is normal for first-time netcode and WebRTC work. A second developer or prior React/Node experience cuts the total by roughly a third.

v2 (Phases 6–8, the Creator Studio and games) adds about 16 more months, reaching a creator beta around month 30. Re-plan v2 after the private beta, using what real users ask for.

## 11. Debugging, asking for help, and open research

### First find the layer

Most bugs live in exactly one layer. Ask these in order before changing code:

1. **Does it build?** Read the first TypeScript error in `pnpm typecheck`, not the last.
2. **Did the request/message leave the browser?** DevTools → Network (HTTP) or Network → WS → Messages (WebSocket).
3. **Did the server receive and accept it?** Server logs show every message type and every Zod rejection.
4. **Did the server send the result back?** Same WS Messages panel, incoming side.
5. **Did the client draw it?** React DevTools for state; the in-game debug overlay (F3) for FPS, ping and player count.

### A good help request (copy this)

```
Feature/layer: realtime → movement (server/features/presence)
Expected: other player moves smoothly
Actual: other player teleports every ~1s
Steps: open two tabs, walk in tab A
Evidence: WS panel shows presence:snapshot every 1000 ms (should be 50 ms)
Already tried: checked TICK_MS in config.ts = 50
Files: apps/server/src/core/room.ts
```

A request like this gets fixed in one reply, and writing it often reveals the bug by itself.

### Open questions to research

- [x] Art direction: true voxels, 2D, or cartoon 3D? This changes the avatar and building tools. **Decided: cartoon 3D** (toon-shaded, raised follow camera, kit building). See [ADR 0011](decisions/0011-cartoon-3d.md) and [art style](art-style.md).
- [x] Avatar format: **Decided:** modular glTF parts (body, hair, top, bottom, shoes, accessories) on one shared skeleton, coloured from the palette. See [art style](art-style.md#characters).
- [ ] Competitors to study: Gather, SpatialChat, Kumospace, WorkAdventure (open source, worth reading), Roblox and Minecraft for building UX.
- [ ] Business model: free personal rooms + paid org seats is the usual one; check what teams pay today.
- [ ] Self-hosted LiveKit vs LiveKit Cloud: compare cost at 50, 500 and 5,000 monthly users.
- [ ] Privacy and law for India and EU users (DPDP Act, GDPR) before storing voice recordings or analytics.
- [ ] Mobile: browser-only, or a React Native app later?

## 12. Starting in Claude Code

Build one phase per session and keep this doc as the source of truth. Put the key rules (section 6) into a `CLAUDE.md` at the repo root first, so every session follows them.

Suggested first prompt:

```
Read CLAUDE.md. Scaffold the AuraHouse monorepo (pnpm workspaces): packages/shared,
apps/server (Fastify + ws + Prisma), apps/client (Vite + React + React Three Fiber).
Add docker-compose with Postgres and LiveKit (dev mode). Implement only Phase 1:
register/login, one World space, WASD movement with 20 Hz server snapshots and
client interpolation, and space chat. Follow the feature-module contract. Explain
each file you create in one line so I can learn from it.
```

After each session, ask Claude Code to explain the hardest file it wrote, then read that file yourself before moving on.
