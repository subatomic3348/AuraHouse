# 0001: Monorepo tooling (pnpm workspaces, TypeScript, ESLint)

Date: 2026-11-27 · Status: accepted

## Context

AuraHouse has a client, a server, and shared code (message schemas, permission rules)
that both sides must agree on. If they lived in separate repos, every change to a
message would mean publishing a package and bumping versions in two places.

## Decision

- **pnpm workspaces.** One repo, one `pnpm install`, one lockfile. `apps/*` and
  `packages/*` are packages that import each other by name (`@aurahouse/protocol`).
  pnpm is fast, saves disk space, and is strict: a package can only import what it
  lists as a dependency. The version is pinned in `package.json` (`packageManager`)
  and installed through Corepack, which ships with Node.
- **pnpm 10, not 11/12.** pnpm 11+ needs Node 22. We are on Node 20. Revisit when we
  upgrade Node.
- **TypeScript 6.0, not 7.** TypeScript 7 (the native rewrite) is out, but
  typescript-eslint only supports `<6.1` so far. Revisit when it supports 7.
- **One shared `tsconfig.base.json`.** Strict settings are written once. Each package
  only adds what is different (DOM for the client, Node types for the server).
- **Shared packages export their `.ts` source directly**, with no build step. Vite and
  the server's dev runner read TypeScript directly, so changes to `protocol` show up
  right away.
- **ESLint 10 + typescript-eslint**, flat config, run once from the root. These are
  only used while developing and never ship to users.

## Consequences

- New developers run `corepack enable` once, then `pnpm install`.
- Adding a package = a folder under `apps/` or `packages/` with a `package.json` and a
  `tsconfig.json` that extends the base.
- Not chosen: Turborepo/Nx (build caching we don't need at this size), Prettier (can be
  added later if formatting arguments start).
