// Reads the server's settings from environment variables (and apps/server/.env),
// checks them with a Zod schema, and exports one typed `config` object.
// Every other file imports settings from here; nothing reads process.env directly.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";

// apps/server/.env, found relative to this file so it works from any working directory.
const envFile = fileURLToPath(new URL("../../.env", import.meta.url));

// loadEnvFile copies .env values into process.env, but never overwrites a variable that
// is already set. So `PORT=4000 pnpm dev` beats the file. A missing .env is fine: the
// defaults below apply.
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const configSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().min(1).default("127.0.0.1"),
  // Env vars are always strings; coerce turns "3000" into the number 3000.
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  // Where Postgres is. No default: the server can't do its job without a database.
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  // Largest WebSocket message the server accepts, in bytes. A bigger one closes that
  // socket, so one client can't make the server buffer huge messages.
  RT_MAX_MESSAGE_BYTES: z.coerce.number().int().min(1024).default(65536),
  // Heartbeat: every this many seconds the server pings each WebSocket. One that has not
  // answered the previous ping by then is dropped (its avatar disappears for everyone).
  // A dead link (laptop asleep, Wi-Fi gone) is noticed within 1-2 times this.
  RT_HEARTBEAT_SECONDS: z.coerce.number().int().min(2).default(10),

  // --- Auth (see docs/decisions/0009-auth-sessions.md) ---
  // Secret that signs session tokens. No default: anyone who knows it can forge a login.
  // Generate one with: openssl rand -base64 48
  JWT_SECRET: z.string().min(32, "must be at least 32 characters"),
  // How long a login lasts before the user must log in again.
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).default(168),
  // bcrypt cost: each +1 doubles the time to hash (and to brute-force) a password.
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  // Send the session cookie only over HTTPS. Must be true in production.
  // (z.stringbool turns "true"/"false" strings into booleans; z.coerce.boolean would
  // turn "false" into true.)
  COOKIE_SECURE: z.stringbool().default(false),

  // --- Movement ---
  // How long the server remembers where a user stood after they left a Space. Rejoin within
  // this time (reconnect, reload, new tab) and you are put back there instead of at spawn.
  MOVE_RESTORE_SECONDS: z.coerce.number().int().min(0).default(300),

  // --- Chat ---
  // Rate limit per user: at most CHAT_RATE_MAX_MESSAGES lines in any CHAT_RATE_WINDOW_SECONDS.
  CHAT_RATE_MAX_MESSAGES: z.coerce.number().int().min(1).default(5),
  CHAT_RATE_WINDOW_SECONDS: z.coerce.number().int().min(1).default(10),
});

export type Config = z.infer<typeof configSchema>;

function loadConfig(): Config {
  const result = configSchema.safeParse(process.env);
  if (!result.success) {
    // Fail fast with a readable message instead of starting with bad settings.
    console.error("Invalid server configuration (check apps/server/.env):");
    for (const issue of result.error.issues) {
      console.error(`  ${issue.path.join(".")}: ${issue.message}`);
    }
    process.exit(1);
  }
  return Object.freeze(result.data);
}

export const config = loadConfig();
