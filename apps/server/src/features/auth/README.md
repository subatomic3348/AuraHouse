# auth (server)

Accounts and login sessions. Email + password (bcrypt), session as a JWT in an httpOnly
cookie named `aurahouse_session`. Cookie and token helpers live in `core/auth.ts`
(`ctx.sessions`) so the realtime gateway can reuse them. Design notes:
`docs/decisions/0009-auth-sessions.md`.

## HTTP routes

Body schemas in `packages/protocol/src/auth.ts`. `MeResponse` =
`{ user: { id, email, displayName }, avatar: { appearance } }`. Errors are `{ error, issues? }`.

- `POST /api/auth/register` `{ email, password, displayName }`: creates the user and a
  default `Avatar` in one transaction, sets the cookie. `201 MeResponse`,
  `400` bad body, `409` email already registered.
- `POST /api/auth/login` `{ email, password }`: `200 MeResponse` + cookie, `400` bad body,
  `401 { error: "invalid email or password" }` for unknown email or wrong password alike.
- `POST /api/auth/logout`: deletes the cookie. Always `204`.
- `GET /api/auth/me`: `200 MeResponse`, or `401` when not logged in.

## Realtime messages

None. The same session cookie also authenticates the `/rt` WebSocket handshake
(see `core/realtime.ts`).
