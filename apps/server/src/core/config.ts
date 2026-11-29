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
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  // Where Postgres is. No default: the server can't do its job without a database.
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  // Largest WebSocket message the server accepts, in bytes. A bigger one closes that
  // socket, so one client can't make the server buffer huge messages.
  RT_MAX_MESSAGE_BYTES: z.coerce.number().int().min(1024).default(65536),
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
