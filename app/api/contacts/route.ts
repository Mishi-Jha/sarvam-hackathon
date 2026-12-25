import { z } from "zod";
import { db } from "@/lib/db";
import { RunError } from "@/lib/runs/errors";
import { handle, respond } from "@/lib/runs/http";
import { currentSession, ensureSession } from "@/lib/session";
import { nameKey, UPI_ID, type Contact } from "@/lib/upi/upi";

const MAX_CONTACTS = 50;
const body = z.strictObject({ name: z.string().trim().min(1).max(60), upiId: z.string().trim().max(130) });
const select = { id: true, name: true, upiId: true };

export function GET() {
  return respond(async () => {
    const sessionId = await currentSession();
    const contacts: Contact[] = sessionId
      ? await db().contact.findMany({ where: { sessionId }, select, orderBy: { nameKey: "asc" } })
      : [];
    return Response.json({ contacts });
  });
}

/** The only way a UPI ID enters the app: typed by the user, never taken from the model. */
export function POST(request: Request) {
  return handle(request, body, async ({ name, upiId }): Promise<Contact> => {
    if (!UPI_ID.test(upiId)) throw new RunError(400, "Check the UPI ID. It looks like name@bank.");
    const sessionId = await ensureSession();
    if ((await db().contact.count({ where: { sessionId } })) >= MAX_CONTACTS) {
      throw new RunError(409, "Your contact list is full. Remove someone first.");
    }
    try {
      return await db().contact.create({ data: { sessionId, name, nameKey: nameKey(name), upiId }, select });
    } catch (error) {
      if ((error as { code?: string }).code !== "P2002") throw error;
      throw new RunError(409, `You already have a contact called ${name}. Use a different name.`);
    }
  });
}
