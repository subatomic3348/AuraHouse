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
  // `seed` is what `prisma db seed` (our db:seed script) runs. Prisma 7 never runs it
  // by itself, not even after a migration.
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  // Optional on purpose: `prisma generate` (run after every `pnpm install`) doesn't need
  // a database, so a fresh clone without .env still installs. `migrate` will complain
  // clearly if it's missing.
  datasource: { url: process.env.DATABASE_URL },
});
