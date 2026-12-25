import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/lib/generated/prisma/client";

const store = globalThis as typeof globalThis & { doitDb?: PrismaClient };

/** Created on first use and kept across hot reloads. */
export function db(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is missing. Add it to .env.");
  store.doitDb ??= new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  return store.doitDb;
}
