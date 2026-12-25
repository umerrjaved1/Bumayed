import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { env } from "@/lib/env";

const connectionString = env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required from Phase 3 onward — see .env.example");
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
    // Hashes stay in the database unless a query asks for them, so a user
    // included in an API response can never carry one.
    omit: { user: { passwordHash: true } },
  });

if (env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
