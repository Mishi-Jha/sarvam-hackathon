import { z } from "zod";
import { startFocus } from "@/lib/focus/service";
import { queueRemindersLater } from "@/lib/push/reminders";
import { RunError } from "@/lib/runs/errors";
import { handle } from "@/lib/runs/http";
import { currentSession } from "@/lib/session";

const body = z.strictObject({ taskId: z.uuid() });

/** Starts five minutes on a task, together. */
export function POST(request: Request) {
  return handle(request, body, async ({ taskId }) => {
    const sessionId = await currentSession();
    if (!sessionId) throw new RunError(404, "That task is no longer open.");
    const focus = await startFocus(sessionId, taskId);
    queueRemindersLater(sessionId);
    return { focus };
  });
}
