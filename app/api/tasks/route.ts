import { db } from "@/lib/db";
import { dueFromDb } from "@/lib/dates/due";
import type { TaskView } from "@/lib/runs/types";
import { currentSession } from "@/lib/session";

const DAY_MS = 24 * 60 * 60_000;

/** Pending tasks, plus anything finished in the last day. */
export async function GET() {
  const sessionId = await currentSession();
  if (!sessionId) return Response.json([]);
  const tasks = await db().task.findMany({
    where: {
      sessionId,
      OR: [{ status: "pending" }, { status: "done", updatedAt: { gte: new Date(Date.now() - DAY_MS) } }],
    },
    orderBy: [{ dueAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
  });
  return Response.json(
    tasks.map((t): TaskView => ({
      id: t.id,
      title: t.title,
      status: t.status === "done" ? "done" : "pending",
      due: t.dueAt ? dueFromDb(t.dueAt, t.dueHasTime) : null,
      remindAt: t.remindAt ? dueFromDb(t.remindAt, true) : null,
    })),
  );
}
