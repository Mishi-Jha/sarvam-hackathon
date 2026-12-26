import { z } from "zod";
import { handle } from "@/lib/runs/http";
import { ensureSession } from "@/lib/session";
import { endTour, startTour } from "@/lib/tour/service";

const body = z.strictObject({ action: z.enum(["start", "end"]) });

/** "See how it works": a guided run through one ignored task, with a sample task and demo mode. */
export function POST(request: Request) {
  return handle(request, body, async ({ action }) => {
    const sessionId = await ensureSession();
    await (action === "start" ? startTour(sessionId) : endTour(sessionId));
    return { ok: true };
  });
}
