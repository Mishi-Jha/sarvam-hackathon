import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "@/lib/generated/prisma/client";

const store = globalThis as typeof globalThis & { doitPool?: Pool; doitDb?: PrismaClient; doitDbMadeBy?: typeof PrismaClient };

/** One set of connections for Prisma and LangGraph. Created on first use and kept across hot reloads. */
export function pool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is missing. Add it to .env.");
  if (!store.doitPool) {
    store.doitPool = new Pool({ connectionString });
    // Hosted databases close idle connections. Without a listener, each one is an uncaught exception.
    store.doitPool.on("error", (error) => console.warn("idle database connection closed:", error.message));
  }
  return store.doitPool;
}

export function db(): PrismaClient {
  // After a schema change, a running dev server still holds a client that doesn't know the new tables.
  // Prisma wraps its client, so instanceof can't tell. The class it was made by can.
  if (!store.doitDb || store.doitDbMadeBy !== PrismaClient) {
    store.doitDb = new PrismaClient({ adapter: new PrismaPg(pool()) });
    store.doitDbMadeBy = PrismaClient;
  }
  return store.doitDb;
}
