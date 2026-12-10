// Colours that come from who you are, not from a choice: skin tone and hair colour are
// picked from a hash of your user id. Every screen computes the same hash from the same id,
// so everyone sees you the same way, and the server needs to know nothing about it.
// (Your shirt is still the body colour you pick in "Edit avatar".) The Phase 5 avatar
// customiser will let people choose these instead.
import { HAIR, SKIN } from "./palette";

// FNV-1a: a tiny, well-known hash that turns any text into a 32-bit whole number. Small
// changes in the text give very different numbers, so ids spread evenly over the colours.
export function hashString(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    // Math.imul multiplies like 32-bit integer maths; >>> 0 keeps the result positive.
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

export type AvatarColors = { skin: (typeof SKIN)[number]; hair: (typeof HAIR)[number] };

export function avatarColorsFor(userId: string): AvatarColors {
  const hash = hashString(userId);
  // Different bits of the hash for each choice, so skin and hair don't move in lockstep.
  return {
    skin: SKIN[hash % SKIN.length] ?? SKIN[0],
    hair: HAIR[(hash >>> 8) % HAIR.length] ?? HAIR[0],
  };
}
