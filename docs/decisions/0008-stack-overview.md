# 0008: Stack overview

Date: 2026-11-30 · Status: accepted

## Context

Notes 0001–0007 each explain one part of the stack. This page is the one-screen summary
at the end of Phase 0: what we use, why, and where the details are.

## Decision

| Layer        | Choice                                    | Why, in one line                                          | Details |
| ------------ | ----------------------------------------- | --------------------------------------------------------- | ------- |
| Repo         | pnpm workspaces, Node 24, TypeScript 6    | One repo, one install; client and server share typed code | 0001    |
| Code quality | ESLint 10 + typescript-eslint, Prettier 3 | ESLint finds bugs, Prettier handles layout                | 0001    |
| HTTP server  | Fastify 5 (+ pino logs), Zod config, tsx  | Fast, typed, plugins fit our feature modules              | 0002    |
| Browser app  | Vite 8 + React 19, dev proxy              | Instant reloads; one origin, so no CORS                   | 0003    |
| Database     | PostgreSQL 18 (Docker) + Prisma 7         | Typed queries and versioned migrations                    | 0004    |
| 3D           | three.js via React Three Fiber + drei     | The 3D scene is written as React components               | 0005    |
| Realtime     | `ws` on `/rt`, same port, Zod per message | Small and fully ours, behind a `Room` interface           | 0006    |
| Client state | Zustand 5                                 | Plain code (the socket) writes, React components read     | 0007    |
| Messages     | Zod schemas in `packages/protocol`        | Server and client agree on every message shape            | 0006    |

**Not in the code yet** (chosen in `docs/architecture.md`, each gets its own note when
its phase starts): Redis and LiveKit (Phase 3), S3-compatible storage, one VPS for beta.
v2 only: Colyseus, Rapier, Creator Studio.

## Consequences

- When a choice changes, update its detailed note **and** this table.
- A new library or service still needs its own numbered note; add a row here too.
