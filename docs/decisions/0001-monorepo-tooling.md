# 0001: Monorepo tooling (pnpm workspaces, TypeScript, ESLint, Prettier)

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
- **Node 24 (LTS)**, pinned in `.nvmrc` and `engines`. We started on Node 20, but it
  reached end-of-life in April 2026, and Fastify's dependencies need Node 22 or newer.
  (Changed 2026-11-27, Phase 0 task 2.)
- **pnpm 10.** It was chosen while we were on Node 20 (pnpm 11+ needs Node 22). Now
  that we're on Node 24, we can upgrade to a newer pnpm as its own small step.
- **TypeScript 6.0, not 7.** TypeScript 7 (the native rewrite) is out, but
  typescript-eslint only supports `<6.1` so far. Revisit when it supports 7.
- **One shared `tsconfig.base.json`.** Strict settings are written once. Each package
  only adds what is different (DOM for the client, Node types for the server).
- **Shared packages export their `.ts` source directly**, with no build step. Vite and
  the server's dev runner read TypeScript directly, so changes to `protocol` show up
  right away.
- **ESLint 10 + typescript-eslint**, flat config, run once from the root. These are
  only used while developing and never ship to users.
- **Prettier 3** for formatting (added 2026-11-30, Phase 0 task 9). The two tools split
  the work: ESLint looks for _bugs_ (unused variables, `any`, unreachable code);
  Prettier only decides _layout_ (line breaks, quotes, commas) so nobody has to.
  Settings in `.prettierrc.json` match the style the code already had: double quotes,
  semicolons, trailing commas, 120-character lines. `.prettierignore` skips generated
  files, the lockfile, migrations, and `docs/architecture.md` (Prettier would pad its
  wide tables). No `eslint-config-prettier`: our ESLint presets contain no formatting
  rules, so the two tools can't disagree.

## Consequences

- New developers run `corepack enable` once, then `pnpm install`.
- Adding a package = a folder under `apps/` or `packages/` with a `package.json` and a
  `tsconfig.json` that extends the base.
- `pnpm format` rewrites files; `pnpm format:check` only reports (use it before a commit).
  Editors can run Prettier on save with its extension.
- Not chosen: Turborepo/Nx (build caching we don't need at this size).
