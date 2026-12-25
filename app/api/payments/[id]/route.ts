import { z } from "zod";
import { db } from "@/lib/db";
import type { PaymentStatus } from "@/lib/generated/prisma/enums";
import { RunError } from "@/lib/runs/errors";
import { handle } from "@/lib/runs/http";
import { currentSession } from "@/lib/session";

const body = z.strictObject({ action: z.enum(["opened", "paid", "not_paid", "cancelled"]) });

/** A payment can only be marked as paid after it was opened, and only because the user says so. */
const FROM: Record<z.infer<typeof body>["action"], PaymentStatus[]> = {
  opened: ["prepared", "opened"],
  paid: ["opened"],
  not_paid: ["opened"],
  cancelled: ["prepared"],
};

export function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, body, async ({ action }) => {
    const id = z.uuid().safeParse((await params).id);
    const sessionId = await currentSession();
    if (!id.success || !sessionId) throw new RunError(404, "That payment was not found.");
    const { count } = await db().payment.updateMany({
      where: { id: id.data, sessionId, status: { in: FROM[action] } },
      data: { status: action },
    });
    if (!count) throw new RunError(409, "That payment has already changed. Load the page again.");
    return { ok: true };
  });
}
