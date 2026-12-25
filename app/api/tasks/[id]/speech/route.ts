import { z } from "zod";
import { sessionNow } from "@/lib/clock";
import { db } from "@/lib/db";
import { RunError } from "@/lib/runs/errors";
import { respond } from "@/lib/runs/http";
import { currentSession } from "@/lib/session";
import { languageOf, say } from "@/lib/voice/service";

/** Speaks a reminder that is due. */
export function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return respond(async () => {
    const id = z.uuid().safeParse((await params).id);
    const sessionId = await currentSession();
    const task =
      id.success && sessionId
        ? await db().task.findFirst({
            where: { id: id.data, sessionId, status: "pending", remindAt: { lte: await sessionNow(sessionId) } },
          })
        : null;
    if (!task) throw new RunError(404, "No reminder is due.");
    return say(task.sessionId, `Hey, it's time for: ${task.title}. Shall we start now?`, languageOf(request));
  });
}
