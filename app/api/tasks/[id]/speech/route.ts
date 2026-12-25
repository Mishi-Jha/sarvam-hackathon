import { z } from "zod";
import { sessionNow } from "@/lib/clock";
import { db } from "@/lib/db";
import { levelOf } from "@/lib/escalation/level";
import { askWhatIsBlocking } from "@/lib/escalation/rules";
import { RunError } from "@/lib/runs/errors";
import { respond } from "@/lib/runs/http";
import { currentSession } from "@/lib/session";
import { languageOf, say } from "@/lib/voice/service";

/** Speaks a reminder that is due, or asks what is wrong once it has been ignored for long enough. */
export function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return respond(async () => {
    const id = z.uuid().safeParse((await params).id);
    const sessionId = await currentSession();
    const now = sessionId ? await sessionNow(sessionId) : new Date();
    const task =
      id.success && sessionId
        ? await db().task.findFirst({
            where: { id: id.data, sessionId, status: "pending", remindAt: { lte: now } },
          })
        : null;
    if (!task) throw new RunError(404, "No reminder is due.");
    const text =
      levelOf(task.remindAt, now) === "grey"
        ? askWhatIsBlocking(task.title)
        : `Hey, it's time for: ${task.title}. Shall we start now?`;
    return say(task.sessionId, text, languageOf(request));
  });
}
