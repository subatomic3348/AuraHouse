// Shapes owned by the avatar feature. The appearance is stored as JSON in the Avatar table,
// so it can grow (hair, hats...) without a database migration; this schema is what keeps
// it in check. Phase 1 keeps it tiny because the art style is not decided yet.
import { z } from "zod";

// "#4f8cff"-style color.
const HexColor = z.string().regex(/^#[0-9a-f]{6}$/i, "must be a hex color like #4f8cff");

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
