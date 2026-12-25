import { z } from "zod";
import { db } from "@/lib/db";
import { FOCUS_LINES, FOCUS_PARTS } from "@/lib/focus/session";
import { RunError } from "@/lib/runs/errors";
import { respond } from "@/lib/runs/http";
import { currentSession } from "@/lib/session";
import { languageOf, say } from "@/lib/voice/service";

/** Speaks one of the fixed lines of an open session. */
export function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return respond(async () => {
    const id = z.uuid().safeParse((await params).id);
    const part = z.enum(FOCUS_PARTS).safeParse(new URL(request.url).searchParams.get("part"));
    const sessionId = await currentSession();
    const focus = id.success && part.success && sessionId
      ? await db().focusSession.findFirst({ where: { id: id.data, sessionId, outcome: null } })
      : null;
    if (!focus) throw new RunError(404, "There is nothing to say.");
    const { title, line } = FOCUS_LINES[part.data!];
    return say(focus.sessionId, `${title.replace(/!$/, "")}. ${line}`, languageOf(request));
  });
}
