import { z } from "zod";
import { db } from "@/lib/db";
import { RunError } from "@/lib/runs/errors";
import { respond } from "@/lib/runs/http";
import { currentSession } from "@/lib/session";
import { say } from "@/lib/voice/service";

/** Speaks the run's latest reply. Callers cannot send their own text, so this cannot be used as a free voice API. */
export function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return respond(async () => {
    const id = z.uuid().safeParse((await params).id);
    const sessionId = await currentSession();
    const run =
      id.success && sessionId ? await db().agentRun.findFirst({ where: { id: id.data, sessionId } }) : null;
    if (!run?.reply) throw new RunError(404, "Bolne ke liye kuch nahi hai.");
    return say(run.sessionId, run.reply);
  });
}
