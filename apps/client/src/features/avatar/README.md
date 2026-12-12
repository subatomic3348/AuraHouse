# avatar (client)

Change how you look, and see others change theirs live.

- `HudLayer` (`AvatarHud`): an "Edit avatar" button that opens a small form: display name,
  body colour (the 10 palette clothing colours), a preview, Save / Cancel. The form
  edits a draft; nothing changes until Save. The draft is checked with the shared
  `UpdateAvatarBody` schema first (instant feedback), then sent with `PUT /api/avatar`
  (`apiPut` in `core/api.ts`). Server problems (`issues` of a 400) are listed in the form.
  On success, `setMyLooks` (`core/session.ts`) updates our own copy, so our avatar, its name
  tag and the "Signed in as" bar change at once. The head colour is kept as it is but no longer drawn: skin and hair colours come from a
  hash of the user id (`core/look/avatarColors.ts`); the preview shows them.
- `SceneLayer` (`NameTags`): a name tag over every avatar, yours included, for everyone in
  core's looks store. A drei `<Html>` label (a DOM `<div>` that follows a 3D point, so it is
  crisp and faces the camera): a dark pill with white Fredoka text, at core's
  `NAME_TAG_HEIGHT`. Movement draws the avatars; core's `FollowAvatar` keeps each tag on its
  avatar, so this feature never imports movement.
- `onMessage`: `avatar:update` → `setLooks` in core's looks store (`core/looks.ts`). The
  names list (presence), the avatars (movement) and the name tags read that store.

Removing this feature from the registry: the app still runs; looks just stop updating
live (they are still correct after a reload), and the name tags are gone.

## HTTP

- `PUT /api/avatar` `{ displayName, appearance }` → `200 { displayName, appearance }`
  (details in the server README).

## Realtime messages

Schemas in `packages/protocol/src/avatar.ts`.

- `avatar:update` (received): `{ type, memberId, displayName, appearance }`. Sent to
  everyone in the Room when a member saves a new look, the sender included.
