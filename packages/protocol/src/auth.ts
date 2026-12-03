// Request and response shapes of the auth feature's HTTP routes (/api/auth/...).
// The server validates request bodies with these; the client will use the same schemas
// for its forms, so both sides agree on the rules.
import { z } from "zod";
import { AvatarAppearance } from "./avatar";

// Emails are compared case-insensitively, so they are stored trimmed and lowercased.
const Email = z.string().trim().toLowerCase().pipe(z.email().max(254));

// How many bytes a string takes in UTF-8 ("a" = 1, "é" = 2, "€" = 3, "😀" = 4).
// Written out by hand because this package runs in both browser and Node.
function utf8Bytes(text: string): number {
  let bytes = 0;
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return bytes;
}

// bcrypt only looks at the first 72 bytes of a password; anything longer would be silently
// ignored. So we cap it instead. (Bytes, not characters: "é" is 2 bytes.)
const NewPassword = z
  .string()
  .min(8, "must be at least 8 characters")
  .refine((p) => utf8Bytes(p) <= 72, "must be at most 72 bytes");

// POST /api/auth/register
export const RegisterBody = z.strictObject({
  email: Email,
  password: NewPassword,
  displayName: z.string().trim().min(1).max(32),
});
export type RegisterBody = z.infer<typeof RegisterBody>;

// POST /api/auth/login. Only "present and not absurd" is checked here: a login must never
// say *why* it failed, so the password rules above are not repeated.
export const LoginBody = z.strictObject({
  email: z.string().trim().toLowerCase().min(1).max(254),
  password: z.string().min(1).max(1024),
});
export type LoginBody = z.infer<typeof LoginBody>;

// Answer of register, login and GET /api/auth/me: who you are and what you look like.
export const MeResponse = z.strictObject({
  user: z.strictObject({
    id: z.string(),
    email: z.string(),
    displayName: z.string(),
  }),
  avatar: z.strictObject({
    appearance: AvatarAppearance,
  }),
});
export type MeResponse = z.infer<typeof MeResponse>;

// Body of every error answer from /api/auth: { error: "invalid email or password" }.
export type AuthError = { error: string; issues?: string[] };
