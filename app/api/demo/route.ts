import { z } from "zod";
import { sessionNow } from "@/lib/clock";
import { db } from "@/lib/db";
import { deliverDueLater } from "@/lib/push/reminders";
import { RunError } from "@/lib/runs/errors";
import { handle } from "@/lib/runs/http";
import { ensureSession } from "@/lib/session";

const body = z.strictObject({ action: z.enum(["on", "off", "skip", "next", "days"]) });
const SKIP_MINUTES = 30;
const DAYS_MINUTES = 2 * 24 * 60;

/** Demo mode moves only this session's clock. Reminders that become due are also sent as notifications. */
export function PATCH(request: Request) {
  return handle(request, body, async ({ action }) => {
    const id = await ensureSession();
    if (action === "on" || action === "off") {
      await db().session.update({ where: { id }, data: { demoMinutes: action === "on" ? 0 : null } });
      return { ok: true };
    }

    let minutes = action === "days" ? DAYS_MINUTES : SKIP_MINUTES;
    if (action === "next") {
      const now = await sessionNow(id);
      const task = await db().task.findFirst({
        where: { sessionId: id, status: "pending", remindAt: { gt: now } },
        orderBy: { remindAt: "asc" },
      });
      if (!task) throw new RunError(409, "No reminder is coming up. Add a task with a time first.");
      minutes = Math.ceil((task.remindAt!.getTime() - now.getTime()) / 60_000);
    }
    const { count } = await db().session.updateMany({
      where: { id, demoMinutes: { not: null } },
      data: { demoMinutes: { increment: minutes } },
    });
    if (!count) throw new RunError(409, "Turn on demo mode first.");
    deliverDueLater(id);
    return { ok: true };
  });
}
