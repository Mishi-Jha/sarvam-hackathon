import "server-only";
import { dueToDb } from "@/lib/dates/due";
import { istNow } from "@/lib/dates/format";
import { db } from "@/lib/db";
import { RunError } from "@/lib/runs/errors";

const SAMPLE = "Submit my assignment to Sharma sir";
const DAY_MS = 24 * 60 * 60_000;

/** Adds a sample task for tomorrow and turns demo mode on. Only on an empty list, because the clock moves for every task. */
export async function startTour(sessionId: string): Promise<void> {
  await endTour(sessionId);
  if (await db().task.count({ where: { sessionId, status: "pending" } })) throw new RunError(409, "The tour needs an empty list. Your tasks are safe.");
  const due = dueToDb(`${istNow(Date.now() + DAY_MS).slice(0, 10)}T10:00`);
  await db().$transaction(async (tx) => {
    const task = await tx.task.create({ data: { sessionId, title: SAMPLE, ...due, remindAt: due.dueAt } });
    await tx.session.update({ where: { id: sessionId }, data: { tourTaskId: task.id, demoMinutes: 0 } });
  });
}

/** Takes away everything the tour added and returns to the real time. Tasks the user added themselves stay. */
export async function endTour(sessionId: string): Promise<void> {
  const { tourTaskId } = await db().session.findUniqueOrThrow({ where: { id: sessionId }, select: { tourTaskId: true } });
  if (!tourTaskId) return;
  const runs = await db().agentRun.findMany({
    where: { sessionId, blockedTaskId: tourTaskId },
    include: { results: { where: { tool: "create_task", ok: true } } },
  });
  const steps = runs.flatMap((run) => run.results.flatMap((r) => (r.result as { id?: string } | null)?.id ?? []));
  await db().$transaction([
    db().task.deleteMany({ where: { sessionId, id: { in: [tourTaskId, ...steps] } } }),
    // The runs stay, because their model calls count towards the daily limit. Without a reason, My Week leaves them out.
    db().agentRun.updateMany({
      where: { id: { in: runs.map((r) => r.id) } },
      data: { blockedTaskId: null, reason: null, ignoredAt: null },
    }),
    db().agentRun.updateMany({
      where: { id: { in: runs.map((r) => r.id) }, status: { in: ["needs_answer", "needs_approval"] } },
      data: { status: "rejected" },
    }),
    db().session.update({ where: { id: sessionId }, data: { tourTaskId: null, demoMinutes: null } }),
  ]);
}
