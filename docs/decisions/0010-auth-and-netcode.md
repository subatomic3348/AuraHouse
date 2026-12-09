# 0010: Auth and netcode for Phase 1 ("walk together")

Date: 2026-12-09 · Status: accepted

## Context

Phase 1 is done when two logged-in users see each other walk and chat. That needs one
answer to "who is this?" for both HTTP and the `/rt` WebSocket, and a movement loop that
feels instant for you, looks smooth for others, can't be cheated, and survives dropped
connections. This note gathers the choices; library details are in 0006 (`ws`) and 0009
(auth).

## Decision

- **One login for both channels.** A JWT in the httpOnly `aurahouse_session` cookie (0009).
  The `/rt` upgrade request carries the same cookie and is checked before the WebSocket
  exists: no valid user → `HTTP 401`, so an anonymous client can't send a single message.
- **Server is the authority, client predicts.** Your avatar moves at once on your screen
  and sends its pose ~15×/s (`MOVE_SEND_RATE_HZ`), only when it moved. The server checks
  bounds (`walkableBounds`, shared with the client) and a **movement budget** (meters that
  refill at run speed × 1.25, capped at 0.5 s), which tolerates network jitter but stops
  teleports. A refused move → `movement:correct`, and the client snaps back.
- **Fixed tick, changes only.** Rooms tick at 20 Hz (`SERVER_TICK_RATE_HZ`); each member
  gets one `movement:snapshot` with the others who changed and who left. Quiet Rooms send
  nothing.
- **Interpolation.** Remote avatars are drawn `INTERPOLATION_DELAY_MS` (100 ms) in the past,
  sliding between the two snapshots around that moment, on a smoothed server-clock estimate.
- **One avatar per user.** The newest tab wins; the old one is closed with
  `RT_CLOSE_REPLACED` and does not auto-reconnect (the tabs would kick each other forever).
- **Reconnects.** The client retries with backoff (1 s doubling to 10 s) and rejoins with
  `presence:join`. The server remembers each user's last accepted pose for
  `MOVE_RESTORE_SECONDS` (300) and puts them back there; the join snapshot's `self` tells
  the client.
- **Heartbeat against ghosts.** Every `RT_HEARTBEAT_SECONDS` (10) the server pings each
  socket (WebSocket ping frames, answered by the browser itself); no pong by the next round
  → terminated → normal Room leave, so a sleeping laptop's avatar vanishes within 10–20 s.

## Consequences

- All live state (Rooms, poses, budgets, remembered poses) is in one process's memory: a
  restart puts everyone back at spawn, and scaling past one process needs Redis (Phase 3) or
  Colyseus behind the `Room` interface.
- The client can't see ping frames, so it can't detect a half-open link from its side; it
  just sees a quiet Room. Add an app-level `rt:ping` only if that becomes a real problem.
- Others see you 100 ms + network delay late. Fine for walking; games would need lag
  compensation (v2).
- No refresh tokens yet: a stolen cookie works until it expires (0009, revisit in Phase 2).
