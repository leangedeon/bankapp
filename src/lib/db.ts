import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// Singleton: evita abrir un pool nuevo en cada recarga de `next dev`.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

// El pool no conecta hasta la primera consulta, así que el build (sin
// DATABASE_URL) puede importar este módulo sin fallar.
function createClient() {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
}

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
