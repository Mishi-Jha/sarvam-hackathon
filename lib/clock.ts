import "server-only";
import { db } from "@/lib/db";

/** The time for this session: the real time, plus any demo mode fast-forward. */
export async function sessionNow(sessionId: string): Promise<Date> {
  const session = await db().session.findUnique({ where: { id: sessionId }, select: { demoMinutes: true } });
  return new Date(Date.now() + (session?.demoMinutes ?? 0) * 60_000);
}
