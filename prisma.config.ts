import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Prisma CLI only (migrate deploy in the Vercel build). Migrations take a
    // Postgres advisory lock, which must not go through Neon's PgBouncer
    // pooler: a pooled connection can keep the lock after the build ends and
    // block every later deploy. The app itself still uses DATABASE_URL.
    url: process.env.DATABASE_URL_UNPOOLED || env("DATABASE_URL"),
  },
});
