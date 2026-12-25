import { z } from "zod";
import { RunError } from "@/lib/runs/errors";
import { handle } from "@/lib/runs/http";
import { startBlockerRun } from "@/lib/runs/service";
import { currentSession } from "@/lib/session";

const body = z.strictObject({ input: z.string().trim().min(1).max(500) });

export const maxDuration = 60;

/** The user's answer to "what's stopping you?". */
export function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, body, async ({ input }) => {
    const id = z.uuid().safeParse((await params).id);
    const sessionId = await currentSession();
    if (!id.success || !sessionId) throw new RunError(404, "That task was not found.");
    return startBlockerRun(sessionId, id.data, input);
  });
}
