import { z } from "zod";
import { sessionNow } from "@/lib/clock";
import { db } from "@/lib/db";
import { queueRemindersLater } from "@/lib/push/reminders";
import { RunError } from "@/lib/runs/errors";
import { handle } from "@/lib/runs/http";
import { currentSession } from "@/lib/session";

const body = z.strictObject({ action: z.enum(["done", "undo", "snooze"]) });
const SNOOZE_MS = 60 * 60_000;

/** The user's own taps. These need no approval, because the tap is the decision. */
export function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, body, async ({ action }) => {
    const id = z.uuid().safeParse((await params).id);
    const sessionId = await currentSession();
    if (!id.success || !sessionId) throw new RunError(404, "That task was not found.");
    const now = await sessionNow(sessionId);
    const { count } = await db().task.updateMany({
      where: { id: id.data, sessionId, status: action === "undo" ? "done" : "pending" },
      data:
        action === "snooze"
          ? { remindAt: new Date(now.getTime() + SNOOZE_MS) }
          : action === "done" ? { status: "done", doneAt: now } : { status: "pending", doneAt: null },
    });
    if (!count) throw new RunError(404, "That task was not found.");
    queueRemindersLater(sessionId);
    return { ok: true };
  });
}
