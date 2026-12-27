import "server-only";
import { dueFromDb, dueToDb } from "@/lib/dates/due";
import { reminderFor, reminderTomorrow } from "@/lib/dates/reminder";
import { nextAfter, parseRepeat } from "@/lib/dates/repeat";
import type { db } from "@/lib/db";

type Tx = Parameters<Parameters<ReturnType<typeof db>["$transaction"]>[0]>[0];

/** Ticks a task off. One that repeats comes back as a new task on its next day, so the finished one still counts. */
export async function finishTask(tx: Tx, sessionId: string, id: string, now: Date): Promise<boolean> {
  const { count } = await tx.task.updateMany({ where: { id, sessionId, status: "pending" }, data: { status: "done", doneAt: now } });
  if (!count) return false;
  const task = await tx.task.findUniqueOrThrow({ where: { id } });
  const repeat = parseRepeat(task.repeat);
  if (!repeat || !task.dueAt) return true;
  const due = nextAfter(repeat, dueFromDb(task.dueAt, task.dueHasTime), now);
  await tx.task.createMany({
    data: [{ sessionId, title: task.title, repeat: task.repeat, after: task.after, repeatOf: id, ...dueToDb(due), remindAt: dueToDb(reminderFor(due, false, now)).dueAt }],
    // repeatOf is unique, so finishing the same task twice cannot add two.
    skipDuplicates: true,
  });
  return true;
}

/** A task skipped for days starts again tomorrow, so it is no longer late. */
export async function restartTask(tx: Tx, sessionId: string, id: string, now: Date): Promise<boolean> {
  const task = await tx.task.findFirst({ where: { id, sessionId, status: "pending" } });
  if (!task) return false;
  const at = reminderTomorrow(now);
  const due = task.dueAt && (task.dueHasTime ? at : at.slice(0, 10));
  await tx.task.update({ where: { id }, data: { ...(due ? dueToDb(due) : {}), remindAt: dueToDb(at).dueAt } });
  return true;
}

/** Moves a finished task back to the list, and takes back the next one it added. */
export async function reopenTask(tx: Tx, sessionId: string, id: string): Promise<boolean> {
  const { count } = await tx.task.updateMany({ where: { id, sessionId, status: "done" }, data: { status: "pending", doneAt: null } });
  if (!count) return false;
  await tx.task.deleteMany({ where: { sessionId, repeatOf: id, status: "pending" } });
  return true;
}
