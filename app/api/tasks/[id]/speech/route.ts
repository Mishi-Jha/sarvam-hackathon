import { z } from "zod";
import { sessionNow } from "@/lib/clock";
import { dueFromDb } from "@/lib/dates/due";
import { db } from "@/lib/db";
import { levelOf } from "@/lib/escalation/level";
import { askWhatIsBlocking, itsTimeFor } from "@/lib/escalation/rules";
import { treatLine } from "@/lib/habits/habits";
import { detectLanguage } from "@/lib/language/detect";
import { phrases, soft } from "@/lib/language/phrases";
import { RunError } from "@/lib/runs/errors";
import { respond } from "@/lib/runs/http";
import { currentSession } from "@/lib/session";
import { languageOf, say } from "@/lib/voice/service";

/** Speaks a reminder that is due, or asks what is wrong once it has been ignored for long enough. ?part=treat: the treat for a finished task. */
export function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return respond(async () => {
    const id = z.uuid().safeParse((await params).id);
    const sessionId = await currentSession();
    if (id.success && sessionId && new URL(request.url).searchParams.get("part") === "treat") {
      const task = await db().task.findFirst({ where: { id: id.data, sessionId, status: "done", reward: { not: null } } });
      if (!task) throw new RunError(404, "There is no treat for that task.");
      return say(sessionId, treatLine({ title: task.title, reward: task.reward! }), languageOf(request), detectLanguage(task.title));
    }
    const now = sessionId ? await sessionNow(sessionId) : new Date();
    const task =
      id.success && sessionId
        ? await db().task.findFirst({
            where: { id: id.data, sessionId, status: "pending", remindAt: { lte: now } },
          })
        : null;
    if (!task) throw new RunError(404, "No reminder is due.");
    const level = levelOf(task.remindAt, now, task.dueAt && dueFromDb(task.dueAt, task.dueHasTime));
    if (level === "fresh") {
      const written = detectLanguage(task.title);
      return say(task.sessionId, `${task.title}. ${phrases(written).freshStart}`, languageOf(request), written);
    }
    const text =
      level === "grey"
        ? askWhatIsBlocking(task.title)
        : task.after ? `Hey, your plan was right after ${soft(task.after)}: ${task.title}. Shall we start now?` : itsTimeFor(task.title);
    return say(task.sessionId, text, languageOf(request));
  });
}
