import { z } from "zod";
import { finishFocus } from "@/lib/focus/service";
import { queueRemindersLater } from "@/lib/push/reminders";
import { RunError } from "@/lib/runs/errors";
import { handle } from "@/lib/runs/http";
import { currentSession } from "@/lib/session";

const body = z.strictObject({ action: z.enum(["done", "more", "stop"]) });

export function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, body, async ({ action }) => {
    const id = z.uuid().safeParse((await params).id);
    const sessionId = await currentSession();
    if (!id.success || !sessionId) throw new RunError(404, "That session was not found.");
    const focus = await finishFocus(sessionId, id.data, action);
    queueRemindersLater(sessionId);
    return { focus };
  });
}
