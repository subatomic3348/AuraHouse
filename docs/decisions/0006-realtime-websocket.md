# 0006: Realtime gateway on `ws`

Date: 2026-11-29 · Status: accepted

## Context

Things other people in a Space must see within ~100 ms (movement, chat, build edits) need
a two-way, always-open connection. HTTP request/response is too slow and one-way for that.

## Decision

- **`ws`** as the WebSocket library. It is the standard Node implementation, small, with
  no framework of its own, so the whole gateway (`apps/server/src/core/realtime.ts`) is
  readable end to end. `@types/ws` adds its TypeScript types.
- **Same port as Fastify** with `noServer: true`: we listen to the "upgrade" event of
  Fastify's Node HTTP server and pass only `/rt` requests to `ws`. One process, one port,
  one proxy entry in Vite. We skip `@fastify/websocket` because it is one more layer to
  learn for something this short.
- **Message shape:** flat JSON objects with a `type` named `<feature>:<action>`, e.g.
  `{ "type": "debug:ping", "sentAt": 1732870000000 }`. Each type has a Zod schema in
  `packages/protocol`, shared by server and client.
- **Validation before any handler:** not JSON, no `type`, unknown `type`, or schema
  mismatch → the server answers `rt:error` with a code, logs it, and keeps the socket
  open. Messages larger than `RT_MAX_MESSAGE_BYTES` close the socket.
- **Features never see `ws`.** They get a `Connection` (`id`, `send`), and later a `Room`
  (interface in `core/room.ts`, not implemented yet).

## Consequences

- Adding a message = a schema in `packages/protocol` + a `defineHandler` entry in the
  feature's `realtime` map. The gateway refuses to start if a type doesn't start with the
  feature's name or is registered twice.
- We write reconnects, heartbeats and Rooms ourselves. If game Instances later need client
  prediction and lag compensation, Colyseus is the upgrade path behind the `Room`
  interface (see architecture.md).

## Update (Phase 1): only logged-in users connect

- The handshake reads the same `aurahouse_session` cookie as the HTTP API (browsers send
  cookies with the WebSocket upgrade request) and checks it with `verifySession()` from
  `core/auth.ts`, then loads the user from the database. No valid user → the gateway
  answers a plain `HTTP 401` and closes the socket; if the database can't be reached, `503`.
- We refuse **before** the upgrade instead of accepting and then closing with a WebSocket
  close code: it is cheaper (no WebSocket is ever created) and a refused client can't send
  even one message.
- Accepted connections carry their user: `Connection.user = { id, displayName }`.
- The browser hides the status of a refused upgrade from page code. So when a connection
  attempt fails, the client asks `GET /api/auth/me`; a `401` there sends it back to the
  login screen and stops the retries.
