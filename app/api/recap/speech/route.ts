import { spokenRecap } from "@/lib/recap/recap";
import { weeklyRecap } from "@/lib/recap/service";
import { RunError } from "@/lib/runs/errors";
import { respond } from "@/lib/runs/http";
import { currentSession } from "@/lib/session";
import { languageOf, say } from "@/lib/voice/service";

/** Speaks this session's own recap, worked out again here so the browser can't choose the words. */
export function GET(request: Request) {
  return respond(async () => {
    const sessionId = await currentSession();
    if (!sessionId) throw new RunError(404, "There is nothing to say.");
    return say(sessionId, spokenRecap(await weeklyRecap(sessionId)), languageOf(request));
  });
}
