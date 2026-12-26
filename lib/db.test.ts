import { expect, test, vi } from "vitest";
import { PrismaClient } from "@/lib/generated/prisma/client";
import { db } from "./db";

const store = globalThis as { doitDbMadeBy?: unknown };

test("one client is reused, and replaced when the generated client changes", () => {
  vi.stubEnv("DATABASE_URL", "postgresql://nobody@localhost:1/none");
  const first = db();
  expect(db()).toBe(first);
  store.doitDbMadeBy = class {}; // as if made before a schema change
  const second = db();
  expect(second).not.toBe(first);
  expect(store.doitDbMadeBy).toBe(PrismaClient);
  expect(db()).toBe(second);
});
