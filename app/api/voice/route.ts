import { respond } from "@/lib/runs/http";
import { currentSession } from "@/lib/session";
import { voiceLimitReached } from "@/lib/voice/service";

/** Tells the page why a reply was silent, because an audio player can't read the error itself. */
export function GET() {
  return respond(async () => {
    const sessionId = await currentSession();
    return Response.json({ limitReached: sessionId !== null && (await voiceLimitReached(sessionId)) });
  });
}
