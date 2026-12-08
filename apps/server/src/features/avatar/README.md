# avatar (server)

How a user looks: their display name and their avatar's appearance (body and head colour).
Saved in Postgres (`User.displayName`, `Avatar.appearance` as JSON) and pushed live to
everyone in the same Room.

## HTTP

Schemas in `packages/protocol/src/avatar.ts`.

- `PUT /api/avatar`: body `{ displayName, appearance }` (the complete new look).
  - `401 { error }`: not logged in (or the user no longer exists).
  - `400 { error, issues }`: the body failed `UpdateAvatarBody` (e.g. empty name, bad colour).
  - `200 { displayName, appearance }`: saved; the answer is the look as stored (name trimmed).

## Realtime messages

- `avatar:update` (server → everyone in the Room, the sender included):
  `{ type, memberId, displayName, appearance }`. `memberId` is the connection id, as in presence.

## How a change reaches everyone

1. The new look is saved (name and appearance in one transaction).
2. For each of the user's connections that is in a Room (`rooms.membersOfUser`), its
   `conn.user.displayName` / `appearance` are updated. Presence reads those when someone
   joins later, so newcomers get the new look without asking the database.
3. `avatar:update` goes to that Room.

Known gap: a connection that is open but has not joined a Room yet (a few ms after a
reconnect) keeps the look it loaded at the handshake until it reconnects.

No rate limit yet; add one with chat's if spamming becomes a problem.
