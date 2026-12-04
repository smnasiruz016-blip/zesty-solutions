import { PrismaClient } from "@prisma/client";
import { runtimeDatabaseUrl } from "@/lib/db-url";

// One client per server process (dev hot-reload would otherwise open a new pool on every change).
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const datasourceUrl = runtimeDatabaseUrl(process.env.DATABASE_URL);

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(datasourceUrl ? { datasourceUrl } : {}),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
