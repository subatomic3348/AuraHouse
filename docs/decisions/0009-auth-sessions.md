# 0009: Auth with bcryptjs, jose and an httpOnly cookie

Date: 2026-12-02 · Status: accepted

## Context

Phase 1 needs accounts: register, log in, log out, "who am I?". The `/rt` WebSocket
handshake must later recognise the same user, from the same cookie. Passwords must never
be stored or logged in a readable form, and the browser must not keep tokens where page
scripts can read them (localStorage).

## Decision

- **bcryptjs** hashes passwords. Same bcrypt algorithm as the native `bcrypt` package,
  written in plain JavaScript, so there is nothing to compile on install (pnpm 10 blocks
  install build scripts by default). Slower than native, which is fine for a few logins.
  Cost factor `BCRYPT_ROUNDS` (default 12) is in `config.ts`.
- **jose** signs and checks the session token, a JWT (HS256, secret `JWT_SECRET`, expiry
  `SESSION_TTL_HOURS`). It is small, has no dependencies, ships its own TypeScript types,
  and works on any string, not only on Fastify requests, so the `/rt` upgrade handler can
  reuse `verifySession()` from `core/auth.ts`.
- **@fastify/cookie** (official Fastify plugin) reads the `Cookie` header and sets
  `Set-Cookie`. The cookie is `httpOnly` (scripts can't read it), `SameSite=Lax` (not sent
  on cross-site form posts), `Path=/`, and `Secure` when `NODE_ENV=production` (HTTPS), so
  it can't be forgotten; off in dev, where phones on the Wi-Fi use plain http.
- **One token, no refresh token yet.** The architecture's checklist asks for short-lived
  JWTs plus a refresh token; that comes with OAuth in Phase 2. Until then logout only
  deletes the cookie; a stolen token stays valid until it expires.
- **Generic login errors.** Unknown email and wrong password both answer
  `401 invalid email or password`, and an unknown email is still checked against a dummy
  hash so the response time does not reveal which emails have accounts.

## Consequences

- Token helpers live in core (`core/auth.ts`), the routes in `features/auth`.
- Changing `JWT_SECRET` logs everyone out.
- Registration answers `409` for a taken email, which does reveal that the email exists.
  Accepted for now; revisit with email verification.
