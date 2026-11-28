// Settings for the Prisma CLI (`prisma migrate`, `prisma generate`, `prisma studio`).
// The running server doesn't read this file; it connects through src/core/db.ts.
import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// Same .env as src/core/config.ts. Prisma 7 no longer loads .env by itself.
if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Optional on purpose: `prisma generate` (run after every `pnpm install`) doesn't need
  // a database, so a fresh clone without .env still installs. `migrate` will complain
  // clearly if it's missing.
  datasource: { url: process.env.DATABASE_URL },
});
