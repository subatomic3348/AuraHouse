# AuraHouse

A persistent, browser-based 3D voxel world: avatars, orgs, Spaces you build together,
and proximity voice/video. The full design is in [`docs/architecture.md`](docs/architecture.md).

**Status: Phase 0 (foundations).** What runs today is a 3D test scene, a health check
that reaches the database, and a WebSocket ping. A walkthrough of every file is in
[`docs/guide/phase-0-walkthrough.pdf`](docs/guide/phase-0-walkthrough.pdf).

## You need

- **Node 24** (see `.nvmrc`; `nvm use` picks it up)
- **Docker** with Compose, for Postgres

## One-time setup

```sh
corepack enable                                     # installs the pnpm version pinned in package.json
pnpm install                                        # also generates the Prisma client
cp apps/server/.env.example apps/server/.env
cp apps/client/.env.example apps/client/.env
docker compose up -d                                # start Postgres
pnpm --filter server db:migrate                     # create the tables
```

## Run it

```sh
docker compose up -d   # if Postgres isn't running already
pnpm dev               # starts the server (port 3000) and the client (port 5173)
```

Open <http://localhost:5173>. You should see:

- a login screen, then the starter plaza with your avatar, and an FPS counter (dev only);
- a green **Server OK · Database OK** panel (it turns amber if you `docker compose stop`);
- a green **Realtime connected** panel with a **Send ping** button that shows the round-trip time.

The health check is also at <http://localhost:5173/api/debug/health>.

### On a phone

The dev server also listens on your Wi-Fi. Find this computer's address (`ip -4 addr`,
e.g. `192.168.1.77`) and open `http://192.168.1.77:5173` on a phone on the same Wi-Fi
(plain `http`, the login cookie is only `Secure` in production). If it doesn't load, the
firewall may be blocking it: `sudo ufw allow from 192.168.1.0/24 to any port 5173 proto tcp`.

## Everyday commands

| Command                           | What it does                                          |
| --------------------------------- | ----------------------------------------------------- |
| `pnpm dev`                        | Start client and server, reload on changes            |
| `pnpm typecheck`                  | TypeScript check for all packages (run before commit) |
| `pnpm lint`                       | ESLint: finds likely bugs                             |
| `pnpm format` / `format:check`    | Prettier: fix / check code layout                     |
| `pnpm --filter server db:migrate` | Apply migrations (`--name <x>` after a schema edit)   |
| `pnpm --filter server db:studio`  | Browse the database in the browser                    |
| `docker compose stop`             | Stop Postgres (data is kept)                          |

## Layout

```
apps/client/      Vite + React + React Three Fiber browser app
  src/core/         feature host, API client, WebSocket client, stores
  src/features/     one folder per feature (debug for now) + index.ts registry
apps/server/      Fastify HTTP + WebSocket server
  src/core/         config, db, HTTP app, realtime gateway, Room interface
  src/features/     one folder per feature + index.ts registry
  prisma/           database schema and migrations
packages/protocol Zod schemas for every realtime message
packages/shared   code shared by client and server (permissions, later)
docs/             architecture, decision notes, guide
```

Each feature is a protocol file + a server folder + a client folder + one line in each
registry. The rules for working in this repo are in [`CLAUDE.md`](CLAUDE.md); why each
tool was chosen is in [`docs/decisions/`](docs/decisions/) (start with
[0008, the overview](docs/decisions/0008-stack-overview.md)).
