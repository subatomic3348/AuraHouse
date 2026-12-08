// Shapes owned by the avatar feature: how someone looks (display name + appearance), the
// PUT /api/avatar request that changes it, and the realtime message that tells the others.
//
// The appearance is stored as JSON in the Avatar table, so it can grow (hair, hats...)
// without a database migration; this schema is what keeps it in check. The display name is
// a normal column on User.
//
//   PUT /api/avatar   client -> server (HTTP)  "this is how I look now", saved in Postgres
//   avatar:update     server -> client (rt)    "member X now looks like this", to their Room
import { z } from "zod";

// "#4f8cff"-style color.
const HexColor = z.string().regex(/^#[0-9a-f]{6}$/i, "must be a hex color like #4f8cff");

// The name shown above an avatar and in the member list. Trimmed, so "  Ada " becomes "Ada"
// and a name of only spaces is refused. Shared with registration (auth.ts).
export const DisplayName = z.string().trim().min(1, "must not be empty").max(32, "must be at most 32 characters");

export const AvatarAppearance = z.strictObject({
  bodyColor: HexColor,
  headColor: HexColor,
});
export type AvatarAppearance = z.infer<typeof AvatarAppearance>;

// Body colors a new avatar can start with, so two new users don't look identical.
const STARTER_BODY_COLORS = ["#4f8cff", "#ff6b6b", "#51cf66", "#fcc419", "#cc5de8", "#20c997"] as const;
const STARTER_HEAD_COLOR = "#f1c27d";

// A fresh appearance for a newly registered user: random body color, default head.
export function defaultAppearance(): AvatarAppearance {
  const index = Math.floor(Math.random() * STARTER_BODY_COLORS.length);
  return { bodyColor: STARTER_BODY_COLORS[index] ?? STARTER_BODY_COLORS[0], headColor: STARTER_HEAD_COLOR };
}

// Everything others see of you: your name and your avatar's appearance.
export const AvatarLooks = z.strictObject({
  displayName: DisplayName,
  appearance: AvatarAppearance,
});
export type AvatarLooks = z.infer<typeof AvatarLooks>;

// PUT /api/avatar: the body is the complete new look, and the answer is the look as saved
// (e.g. with the name trimmed).
export const UpdateAvatarBody = AvatarLooks;
export type UpdateAvatarBody = AvatarLooks;

// Server -> everyone in the Room (the one who changed included): member `memberId` (a
// connection id, like in presence) now looks like this.
export const AvatarUpdated = AvatarLooks.extend({
  type: z.literal("avatar:update"),
  memberId: z.string(),
});
export type AvatarUpdated = z.infer<typeof AvatarUpdated>;

// Any avatar message the server sends. Only one for now; a union so more can be added.
export const AvatarServerMessage = z.discriminatedUnion("type", [AvatarUpdated]);
export type AvatarServerMessage = z.infer<typeof AvatarServerMessage>;

// Body of every error answer from /api/avatar: { error: "not logged in" }.
export type AvatarError = { error: string; issues?: string[] };
