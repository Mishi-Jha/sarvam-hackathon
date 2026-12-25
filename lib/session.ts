import "server-only";
import { cookies } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";

const COOKIE = "doit_session";

/** The random session id in an httpOnly cookie is the only identity a user has. */
export async function currentSession(): Promise<string | null> {
  const id = z.uuid().safeParse((await cookies()).get(COOKIE)?.value);
  if (!id.success) return null;
  return (await db().session.findUnique({ where: { id: id.data } }))?.id ?? null;
}

export async function ensureSession(): Promise<string> {
  const existing = await currentSession();
  if (existing) return existing;
  const { id } = await db().session.create({ data: {} });
  (await cookies()).set(COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 30 * 24 * 60 * 60,
    path: "/",
  });
  return id;
}
