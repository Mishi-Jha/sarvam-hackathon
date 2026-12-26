import { handleCallback } from "@vercel/queue";
import { deliver, reminderSchema } from "@/lib/push/reminders";

/** Called by Vercel's queue when a reminder is due. vercel.json connects the two, which also makes this route private. */
export const POST = handleCallback(async (message) => deliver(reminderSchema.parse(message)), {
  retry: (_error, { deliveryCount }) => (deliveryCount >= 5 ? { acknowledge: true } : { afterSeconds: 30 * deliveryCount }),
});
