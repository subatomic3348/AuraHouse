# debug (server)

Phase 0 checks that the stack is wired up correctly.

## HTTP routes

- `GET /api/debug/health`: `200 { ok: true, db: { ok: true, users } }` when the database
  answers, `503 { ok: false, db: { ok: false, error } }` when it does not.

## Realtime messages

Schemas in `packages/protocol/src/debug.ts`.

- `debug:ping` (client → server): `{ type, sentAt }`, `sentAt` = client time in ms.
- `debug:pong` (server → client): `{ type, sentAt, serverTime }`. `sentAt` is echoed back,
  so the client can measure round-trip time as `Date.now() - sentAt`.
