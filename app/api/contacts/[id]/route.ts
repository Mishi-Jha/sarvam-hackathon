import { z } from "zod";
import { db } from "@/lib/db";
import { RunError } from "@/lib/runs/errors";
import { respond } from "@/lib/runs/http";
import { currentSession } from "@/lib/session";

export function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return respond(async () => {
    const id = z.uuid().safeParse((await params).id);
    const sessionId = await currentSession();
    if (!id.success || !sessionId) throw new RunError(404, "That contact was not found.");
    const { count } = await db().contact.deleteMany({ where: { id: id.data, sessionId } });
    if (!count) throw new RunError(404, "That contact was not found.");
    return Response.json({ ok: true });
  });
}
