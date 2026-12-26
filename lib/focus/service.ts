import "server-only";
import { sessionNow } from "@/lib/clock";
import { dueToDb } from "@/lib/dates/due";
import { reminderTomorrow } from "@/lib/dates/reminder";
import { db } from "@/lib/db";
import { RunError } from "@/lib/runs/errors";
import type { FocusAction, FocusView } from "@/lib/runs/types";
import { finishTask } from "@/lib/tasks/finish";
import { FOCUS_MS } from "./session";

/** If the user walks away, the task comes back after this long. */
const COME_BACK_MS = 30 * 60_000;
/** An unanswered session is offered again for this long, for example after a reload. */
const OPEN_MS = FOCUS_MS + 10 * 60_000;

type Row = { id: string; taskId: string; createdAt: Date; task: { title: string } };
const view = (row: Row): FocusView => ({
  id: row.id,
  taskId: row.taskId,
  title: row.task.title,
  elapsedMs: Math.max(0, Date.now() - row.createdAt.getTime()),
});
const include = { task: { select: { title: true } } };

export async function openFocus(sessionId: string): Promise<FocusView | null> {
  const row = await db().focusSession.findFirst({
    where: { sessionId, outcome: null, createdAt: { gte: new Date(Date.now() - OPEN_MS) }, task: { status: "pending" } },
    orderBy: { createdAt: "desc" },
    include,
  });
  return row && view(row);
}

export async function startFocus(sessionId: string, taskId: string): Promise<FocusView> {
  const remindAt = new Date((await sessionNow(sessionId)).getTime() + COME_BACK_MS);
  const { count } = await db().task.updateMany({ where: { id: taskId, sessionId, status: "pending" }, data: { remindAt } });
  if (!count) throw new RunError(404, "That task is no longer open.");
  await db().focusSession.updateMany({ where: { sessionId, outcome: null }, data: { outcome: "left" } });
  return view(await db().focusSession.create({ data: { sessionId, taskId }, include }));
}

/** Saves how it went. Returns the next session when the user wants five more minutes. */
export async function finishFocus(sessionId: string, id: string, action: FocusAction): Promise<FocusView | null> {
  const claimed = await db().focusSession.updateMany({ where: { id, sessionId, outcome: null }, data: { outcome: action } });
  if (!claimed.count) throw new RunError(409, "That session has already ended.");
  const { taskId } = await db().focusSession.findUniqueOrThrow({ where: { id } });
  if (action === "more") return startFocus(sessionId, taskId);
  const now = await sessionNow(sessionId);
  if (action === "done") {
    await db().$transaction((tx) => finishTask(tx, sessionId, taskId, now));
  } else {
    await db().task.updateMany({ where: { id: taskId, sessionId, status: "pending" }, data: { remindAt: dueToDb(reminderTomorrow(now)).dueAt } });
  }
  return null;
}
