# 0002: Server HTTP, config, and dev runner

Date: 2026-11-27 · Status: accepted

## Context

The server needs an HTTP framework, a safe way to read settings, readable logs while
developing, and a way to run TypeScript without a build step.

## Decision

- **Fastify 5** for HTTP. It is fast and typed, and its plugin system matches our
  feature modules (each feature registers its routes under `/api/<name>`). Its built-in
  logger, **pino**, logs every request as JSON with a request id, status code, and
  response time. No extra code needed.
- **pino-pretty** (dev only) turns those JSON lines into readable colored output when
  `NODE_ENV=development`. Production keeps raw JSON, which log tools can search.
- **Zod for config.** `src/core/config.ts` parses `process.env` with a schema: it checks
  types, fills in defaults, and turns strings into numbers. If anything is wrong, the
  server refuses to start and names the bad variable. The rest of the code imports a
  typed `config`, never `process.env`. Zod is also our message-validation library
  (`packages/protocol`), so it's one tool for both.
- **Node's built-in `process.loadEnvFile()`** instead of `dotenv`: it is part of Node
  since 20.12, so it's one less library.
- **`.env` lives in `apps/server/`.** These settings belong to the server only. The client
  will use Vite's own `VITE_*` env handling.
- **tsx** runs `src/index.ts` directly and restarts on file changes (`tsx watch`).
  Node 20 can't run TypeScript by itself. A production build step comes later.

## Consequences

- Fresh setup: `cp apps/server/.env.example apps/server/.env`.
- Every new setting = one line in the schema + one line in `.env.example`.
- `buildApp()` is separate from `listen()`, so tests can use `app.inject()` later.
