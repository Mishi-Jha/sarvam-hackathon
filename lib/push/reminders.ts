import "server-only";
import { send } from "@vercel/queue";
import { after } from "next/server";
import { z } from "zod";
import { sessionNow } from "@/lib/clock";
import { db } from "@/lib/db";
import { dueFromDb } from "@/lib/dates/due";
import { levelOf } from "@/lib/escalation/level";
import { TIMING } from "@/lib/escalation/rules";
import { soft } from "@/lib/language/phrases";
import { notify, type Note } from "./send";

export const REMINDER_TOPIC = "reminders";

/** due: the reminder itself. stuck: the one follow-up, when it has been ignored long enough for the app to go grey. */
export const reminderSchema = z.object({ taskId: z.uuid(), remindAt: z.iso.datetime(), kind: z.enum(["due", "stuck"]) });
type Reminder = z.infer<typeof reminderSchema>;

const MINUTE_MS = 60_000;
const DAY_MS = 1440 * MINUTE_MS;
// The queue holds a message for at most 7 days. A later reminder is queued again on the way.
const MAX_WAIT_MS = 6 * DAY_MS;

const showAt = ({ remindAt, kind }: Reminder) => Date.parse(remindAt) + (kind === "stuck" ? TIMING.greyAfter * MINUTE_MS : 0);

async function enqueue(reminder: Reminder, waitMs: number) {
  // The queue exists only on Vercel. On a computer, demo mode still sends notifications.
  if (!process.env.VERCEL) return;
  const delaySeconds = Math.ceil(Math.min(Math.max(waitMs, 0), MAX_WAIT_MS) / 1000);
  await send(REMINDER_TOPIC, reminder, { delaySeconds, retentionSeconds: delaySeconds + DAY_MS / 1000 });
}

/** Queues a notification for each reminder that does not have one yet. */
async function queueReminders(sessionId: string) {
  if (!(await db().pushSubscription.count({ where: { sessionId } }))) return;
  const now = await sessionNow(sessionId);
  const tasks = await db().task.findMany({ where: { sessionId, status: "pending", remindAt: { gt: now } } });
  for (const { id, remindAt, queuedFor } of tasks) {
    if (!remindAt || queuedFor?.getTime() === remindAt.getTime()) continue;
    await enqueue({ taskId: id, remindAt: remindAt.toISOString(), kind: "due" }, remindAt.getTime() - now.getTime());
    await db().task.updateMany({ where: { id, remindAt }, data: { queuedFor: remindAt } });
  }
}

const words = (title: string, kind: Reminder["kind"], after: string | null): Omit<Note, "taskId"> =>
  kind === "due"
    ? { title, body: after ? `Your plan was right after ${soft(after)}. Shall we start?` : "It's time for this. Shall we start?" }
    : { title: `Still putting this off: ${title}`, body: "Tell me what's stopping you, and I'll help." };

/** Shows a reminder, unless the task was finished, moved or already shown. Safe to call twice. */
export async function deliver(reminder: Reminder): Promise<void> {
  const { taskId, kind } = reminder;
  const task = await db().task.findFirst({ where: { id: taskId, status: "pending", remindAt: reminder.remindAt } });
  if (!task) return;
  const early = showAt(reminder) - (await sessionNow(task.sessionId)).getTime();
  if (early > MINUTE_MS) return enqueue(reminder, early);

  const fresh = levelOf(task.remindAt, await sessionNow(task.sessionId), task.dueAt && dueFromDb(task.dueAt, task.dueHasTime)) === "fresh";
  const key = `${kind} ${reminder.remindAt}`;
  const { count } = await db().task.updateMany({
    where: { id: taskId, OR: [{ notified: null }, { notified: { not: key } }] },
    data: { notified: key },
  });
  if (!count) return;
  try {
    await notify(task.sessionId, { ...(fresh ? { title: task.title, body: "A few days slipped by, and that's okay. Shall we start fresh?" } : words(task.title, kind, task.after)), taskId });
  } catch (error) {
    // Not shown after all, so the queue's next attempt may try again.
    await db().task.updateMany({ where: { id: taskId, notified: key }, data: { notified: task.notified } });
    throw error;
  }
  if (kind === "due" && !fresh) await enqueue({ ...reminder, kind: "stuck" }, showAt({ ...reminder, kind: "stuck" }) - showAt(reminder));
}

/** Demo mode moves the clock, which the queue cannot know, so what became due is shown right away. */
async function deliverDue(sessionId: string) {
  const now = await sessionNow(sessionId);
  const tasks = await db().task.findMany({
    where: { sessionId, status: "pending", remindAt: { lte: now } },
    orderBy: { remindAt: "desc" },
    take: 3,
  });
  for (const { id, remindAt, notified } of tasks) {
    const stuck = { taskId: id, remindAt: remindAt!.toISOString(), kind: "stuck" as const };
    if (showAt(stuck) <= now.getTime()) await deliver(stuck);
    else if (!notified?.endsWith(stuck.remindAt)) await deliver({ ...stuck, kind: "due" });
  }
}

const later = (work: (sessionId: string) => Promise<void>) => (sessionId: string) =>
  after(() => work(sessionId).catch((error) => console.error("reminders failed", (error as Error).message)));

/** Call after anything that may change a reminder. Runs once the response is sent, so nobody waits for it. */
export const queueRemindersLater = later(queueReminders);
export const deliverDueLater = later(deliverDue);
