import { z } from "zod";
import { sessionNow } from "@/lib/clock";
import { db } from "@/lib/db";
import type { MessageStatus } from "@/lib/generated/prisma/enums";
import { RunError } from "@/lib/runs/errors";
import { handle } from "@/lib/runs/http";
import { currentSession } from "@/lib/session";

const body = z.strictObject({ action: z.enum(["opened", "sent", "finished", "not_sent", "cancelled"]) });

/** What each answer needs the message to be, and what it becomes. Sent is only ever the user's own word. */
const MOVES: Record<z.infer<typeof body>["action"], { from: MessageStatus[]; to: MessageStatus }> = {
  opened: { from: ["prepared", "opened"], to: "opened" },
  sent: { from: ["opened"], to: "sent" },
  finished: { from: ["opened"], to: "sent" },
  not_sent: { from: ["opened"], to: "prepared" },
  cancelled: { from: ["prepared", "opened"], to: "cancelled" },
};

export function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, body, async ({ action }) => {
    const id = z.uuid().safeParse((await params).id);
    const sessionId = await currentSession();
    if (!id.success || !sessionId) throw new RunError(404, "That message was not found.");
    const { from, to } = MOVES[action];
    const now = await sessionNow(sessionId);
    await db().$transaction(async (tx) => {
      const { count } = await tx.message.updateMany({ where: { id: id.data, sessionId, status: { in: from } }, data: { status: to } });
      if (!count) throw new RunError(409, "That message has already changed. Load the page again.");
      if (action !== "finished") return;
      const { taskId } = await tx.message.findUniqueOrThrow({ where: { id: id.data } });
      await tx.task.updateMany({ where: { id: taskId, sessionId }, data: { status: "done", doneAt: now } });
    });
    return { ok: true };
  });
}
