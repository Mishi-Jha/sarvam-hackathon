import { z } from "zod";
import { db } from "@/lib/db";
import { queueRemindersLater } from "@/lib/push/reminders";
import { notify, pushKeys, subscriptionSchema } from "@/lib/push/send";
import { RunError } from "@/lib/runs/errors";
import { handle, respond } from "@/lib/runs/http";
import { currentSession, ensureSession } from "@/lib/session";

const MAX_BROWSERS = 5;

/** The public key a browser needs to subscribe. */
export function GET() {
  return respond(async () => Response.json({ publicKey: (await pushKeys()).publicKey }));
}

/** Turns notifications on for this browser. welcome shows one right away, as proof that it works. */
export function POST(request: Request) {
  return handle(request, subscriptionSchema.extend({ welcome: z.boolean() }), async ({ endpoint, keys, welcome }) => {
    const sessionId = await ensureSession();
    const others = await db().pushSubscription.count({ where: { sessionId, endpoint: { not: endpoint } } });
    if (others >= MAX_BROWSERS) throw new RunError(409, "Notifications are already on in 5 browsers. Turn one off first.");
    const data = { sessionId, p256dh: keys.p256dh, auth: keys.auth };
    await db().pushSubscription.upsert({ where: { endpoint }, create: { endpoint, ...data }, update: data });
    if (welcome) {
      await notify(sessionId, { title: "Notifications are on", body: "I'll nudge you when it's time, even when KaamAI is closed." }).catch(() => {
        throw new RunError(502, "Notifications are on, but the test one didn't go through.");
      });
    }
    queueRemindersLater(sessionId);
    return { ok: true };
  });
}

export function DELETE(request: Request) {
  return handle(request, z.object({ endpoint: z.string().max(1000) }), async ({ endpoint }) => {
    const sessionId = await currentSession();
    if (sessionId) await db().pushSubscription.deleteMany({ where: { sessionId, endpoint } });
    return { ok: true };
  });
}
