// Messages owned by the presence feature: who is in the Space with you.
//
// `presence:join` is used in both directions, with a different shape each way:
//   client -> server  PresenceJoinRequest  "put me in the Lobby"
//   server -> client  PresenceJoined      "someone else came in"
import { z } from "zod";
import { AvatarAppearance } from "./avatar";
import { SpaceInfo } from "./space";

// One person in a Space and how they look. `id` is their connection id, not their user id. A
// user is in a Space at most once: joining from a new tab replaces the old one (see the server
// presence README). If they change their look later, the avatar feature sends avatar:update.
export const PresenceMember = z.strictObject({
  id: z.string(),
  userId: z.string(),
  displayName: z.string(),
  appearance: AvatarAppearance,
});
export type PresenceMember = z.infer<typeof PresenceMember>;

// Client -> server, right after connecting. Phase 1 always joins the Lobby; Phase 2 adds a
// `spaceId` to pick another Space.
export const PresenceJoinRequest = z.strictObject({
  type: z.literal("presence:join"),
});
export type PresenceJoinRequest = z.infer<typeof PresenceJoinRequest>;

// Server -> the client that just joined: the Space, who you are, and everyone inside
// (including you).
export const PresenceState = z.strictObject({
  type: z.literal("presence:state"),
  space: SpaceInfo,
  selfId: z.string(),
  members: z.array(PresenceMember),
});
export type PresenceState = z.infer<typeof PresenceState>;

// Server -> everyone else in the Space: a new member came in.
export const PresenceJoined = z.strictObject({
  type: z.literal("presence:join"),
  member: PresenceMember,
});
export type PresenceJoined = z.infer<typeof PresenceJoined>;

// Server -> everyone left in the Space: a member left (closed the tab, lost connection).
export const PresenceLeft = z.strictObject({
  type: z.literal("presence:leave"),
  memberId: z.string(),
});
export type PresenceLeft = z.infer<typeof PresenceLeft>;

// Any presence message the server sends. A "discriminated union" picks the right schema by
// looking at `type` first, so the client can check every message with one parse.
export const PresenceServerMessage = z.discriminatedUnion("type", [PresenceState, PresenceJoined, PresenceLeft]);
export type PresenceServerMessage = z.infer<typeof PresenceServerMessage>;
