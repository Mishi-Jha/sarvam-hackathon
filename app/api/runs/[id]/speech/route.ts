import { z } from "zod";
import { db } from "@/lib/db";
import { LANGUAGES } from "@/lib/language/detect";
import { RunError } from "@/lib/runs/errors";
import { respond } from "@/lib/runs/http";
import { currentSession } from "@/lib/session";
import { languageOf, say } from "@/lib/voice/service";

/** Speaks the run's latest reply. Callers cannot send their own text, so this cannot be used as a free voice API. */
export function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return respond(async () => {
    const id = z.uuid().safeParse((await params).id);
    const sessionId = await currentSession();
    const run =
      id.success && sessionId ? await db().agentRun.findFirst({ where: { id: id.data, sessionId } }) : null;
    if (!run?.reply) throw new RunError(404, "There is nothing to say yet.");
    return say(run.sessionId, run.reply, languageOf(request), LANGUAGES.find((l) => l === run.language));
  });
}
