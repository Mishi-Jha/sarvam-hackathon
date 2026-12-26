import "server-only";
import { generateVAPIDKeys, sendNotification } from "web-push";
import { z } from "zod";
import { db } from "@/lib/db";

/** Browsers' own push services. The server posts to this address, so nothing else is accepted. */
const HOSTS = [/^fcm\.googleapis\.com$/, /^([\w-]+\.)*push\.services\.mozilla\.com$/, /^([\w-]+\.)*push\.apple\.com$/, /^([\w-]+\.)*notify\.windows\.com$/];

export function isPushEndpoint(value: string): boolean {
  const url = URL.parse(value);
  return url?.protocol === "https:" && !url.port && HOSTS.some((host) => host.test(url.hostname));
}

export const subscriptionSchema = z.object({
  endpoint: z.string().max(1000).refine(isPushEndpoint, "Unknown push service"),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

/** What the service worker shows. taskId adds the Done and In 1 hour buttons. */
export type Note = { title: string; body: string; taskId?: string };

const HOUR_S = 60 * 60;
/** Push services want a contact address for the sender. */
const CONTACT = "https://github.com/Mishi-Jha/sarvam-hackathon";

/** The app's own key pair for push. Made once and kept in the database, so there is nothing to set up. */
export async function pushKeys(): Promise<{ publicKey: string; privateKey: string }> {
  const saved = await db().pushKeys.findUnique({ where: { id: 1 } });
  // An empty update keeps the first pair if two requests arrive together.
  return saved ?? db().pushKeys.upsert({ where: { id: 1 }, create: { id: 1, ...generateVAPIDKeys() }, update: {} });
}

/** Sends to every browser the user turned on. Throws only if every one failed for a reason that may pass. */
export async function notify(sessionId: string, note: Note): Promise<void> {
  const [keys, subscriptions] = await Promise.all([pushKeys(), db().pushSubscription.findMany({ where: { sessionId } })]);
  const results = await Promise.all(
    subscriptions.map(async ({ id, endpoint, p256dh, auth }) => {
      try {
        await sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(note), {
          vapidDetails: { subject: CONTACT, publicKey: keys.publicKey, privateKey: keys.privateKey },
          TTL: HOUR_S,
          urgency: "high",
          timeout: 10_000,
        });
        return "sent";
      } catch (error) {
        const code = (error as { statusCode?: number }).statusCode;
        console.error("push failed", code ?? (error as Error).message);
        // The browser was turned off or the app removed.
        if (code !== 404 && code !== 410) return "failed";
        await db().pushSubscription.deleteMany({ where: { id } });
        return "gone";
      }
    }),
  );
  if (results.includes("failed") && !results.includes("sent")) throw new Error("No notification could be sent.");
}
