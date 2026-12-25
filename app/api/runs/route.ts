import { z } from "zod";
import { handle } from "@/lib/runs/http";
import { startRun } from "@/lib/runs/service";
import { ensureSession } from "@/lib/session";

const body = z.strictObject({ input: z.string().trim().min(1).max(500) });

export const maxDuration = 60;

export function POST(request: Request) {
  return handle(request, body, async ({ input }) => startRun(await ensureSession(), input));
}
