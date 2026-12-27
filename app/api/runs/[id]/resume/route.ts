import { z } from "zod";
import { isDue } from "@/lib/dates/due";
import { MAX_HABIT } from "@/lib/habits/habits";
import { queueRemindersLater } from "@/lib/push/reminders";
import { handle } from "@/lib/runs/http";
import { RunError } from "@/lib/runs/errors";
import { resumeRun } from "@/lib/runs/service";
import { currentSession } from "@/lib/session";
import { MAX_MESSAGE } from "@/lib/tools/registry";

const edit = z.strictObject({
  index: z.number().int().min(0),
  include: z.boolean(),
  title: z.string().trim().min(1).max(200).optional(),
  text: z.string().trim().min(1).max(MAX_MESSAGE).optional(),
  repeat: z.boolean().optional(),
  after: z.string().trim().min(1).max(MAX_HABIT).optional(),
  reward: z.string().trim().min(1).max(MAX_HABIT).optional(),
  due: z.string().refine(isDue).nullable().optional(),
});
const body = z.union([
  z.strictObject({ type: z.literal("answer"), text: z.string().trim().min(1).max(500) }),
  z.strictObject({ type: z.literal("approval"), approved: z.literal(false) }),
  z.strictObject({ type: z.literal("approval"), approved: z.literal(true), edits: z.array(edit).max(50) }),
]);

export const maxDuration = 60;

export function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, body, async (resume) => {
    const id = z.uuid().safeParse((await params).id);
    const sessionId = await currentSession();
    if (!id.success || !sessionId) throw new RunError(404, "That plan was not found.");
    const run = await resumeRun(sessionId, id.data, resume);
    queueRemindersLater(sessionId);
    return run;
  });
}
