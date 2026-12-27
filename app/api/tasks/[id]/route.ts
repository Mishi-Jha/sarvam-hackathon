import { z } from "zod";
import { sessionNow } from "@/lib/clock";
import { db } from "@/lib/db";
import { queueRemindersLater } from "@/lib/push/reminders";
import { RunError } from "@/lib/runs/errors";
import { finishTask, reopenTask, restartTask } from "@/lib/tasks/finish";
import { handle } from "@/lib/runs/http";
import { currentSession } from "@/lib/session";

const body = z.strictObject({ action: z.enum(["done", "undo", "snooze", "restart", "drop"]) });
const SNOOZE_MS = 60 * 60_000;

/** The user's own taps. These need no approval, because the tap is the decision. */
export function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, body, async ({ action }) => {
    const id = z.uuid().safeParse((await params).id);
    const sessionId = await currentSession();
    if (!id.success || !sessionId) throw new RunError(404, "That task was not found.");
    const now = await sessionNow(sessionId);
    const changed = await db().$transaction(async (tx) => {
      if (action === "done") return finishTask(tx, sessionId, id.data, now);
      if (action === "undo") return reopenTask(tx, sessionId, id.data);
      if (action === "restart") return restartTask(tx, sessionId, id.data, now);
      const { count } = await tx.task.updateMany({
        where: { id: id.data, sessionId, status: "pending" },
        data: action === "drop" ? { status: "cancelled" } : { remindAt: new Date(now.getTime() + SNOOZE_MS) },
      });
      return count > 0;
    });
    if (!changed) throw new RunError(404, "That task was not found.");
    queueRemindersLater(sessionId);
    return { ok: true };
  });
}
