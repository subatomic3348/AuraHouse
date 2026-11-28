# 0004: Postgres in Docker Compose, Prisma 7 with the pg adapter

Date: 2026-11-29 · Status: accepted

## Context

Users, orgs and spaces must survive a restart, so the server needs a database
(architecture.md §3, §5). Locally it should start with one command, without installing
Postgres on the machine.

## Decision

- **PostgreSQL 18 in `docker-compose.yml`.** `docker compose up -d` starts it. The port
  is bound to `127.0.0.1` only. Data lives in the named volume `pgdata` (Postgres 18 keeps
  it under `/var/lib/postgresql`). The credentials in the compose file are for this local
  database only; the server reads `DATABASE_URL` from `apps/server/.env` via `config.ts`.
- **Prisma 7.10** (not the 8.0 release candidate). `prisma/schema.prisma` describes the tables;
  `prisma migrate dev` turns changes into SQL files in `prisma/migrations/`, which are
  committed and replayed in order on every database. Prisma 7 is set up differently from
  most older tutorials:
  - The connection URL is in **`prisma.config.ts`**, not in the schema. That file loads
    `.env` with `process.loadEnvFile()` (no `dotenv`, same as ADR 0002).
  - The client is **generated into `src/generated/prisma`** and git-ignored. It is rebuilt
    by `prisma generate`, which runs after every `pnpm install` (`postinstall`).
  - Queries go through a **driver adapter**: `@prisma/adapter-pg` (uses the standard `pg`
    driver and its connection pool). New connections time out after 2 s.
- **pnpm `onlyBuiltDependencies`** lists `prisma` and `@prisma/engines`, because pnpm 10
  skips dependencies' install scripts by default and Prisma needs them to fetch its
  migration engine.
- **`/api/health` checks the database** with `db.user.count()`: `200` with the user count
  when it works, `503` with `{ ok: false, db: { ok: false, error } }` when it doesn't. The
  real error goes only to the log. The client reads a 503 as an answer, not as a failure.

## Consequences

- Fresh setup adds `docker compose up -d` and `pnpm --filter server db:migrate`.
- Every schema change = edit `schema.prisma` + `db:migrate --name <change>` + commit the
  new migration folder.
- The server starts even when Postgres is down (Prisma connects on first query); health shows it.
- Tables are added one phase at a time; only `User` exists now.
