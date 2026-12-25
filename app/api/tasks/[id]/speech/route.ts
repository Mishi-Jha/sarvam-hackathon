import { z } from "zod";
import { db } from "@/lib/db";
import { RunError } from "@/lib/runs/errors";
import { respond } from "@/lib/runs/http";
import { currentSession } from "@/lib/session";
import { say } from "@/lib/voice/service";

/** Speaks a reminder that is due. */
export function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return respond(async () => {
    const id = z.uuid().safeParse((await params).id);
    const sessionId = await currentSession();
    const task =
      id.success && sessionId
        ? await db().task.findFirst({
            where: { id: id.data, sessionId, status: "pending", remindAt: { lte: new Date() } },
          })
        : null;
    if (!task) throw new RunError(404, "Abhi koi reminder nahi hai.");
    return say(task.sessionId, `Suno, yaad dila rahi hoon: ${task.title}. Chalo, abhi shuru karte hain?`);
  });
}
