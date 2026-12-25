/** When to remind, worked out from the due date. Used by the server and the plan screen. */

export const REMINDER_HOUR = { task: "09:00", deadline: "18:00", late: "21:00" } as const;
const SOON_MS = 30 * 60_000;
const IST_OFFSET_MS = 330 * 60_000;

const DEADLINE = /\b(tak|pehle|pahle|before|by|deadline|last date)\b|तक|पहले|आखिरी/i;

/** "Friday tak" and "Friday se pehle" are deadlines. "Friday ko" is not. */
export const isDeadline = (phrase: string) => DEADLINE.test(phrase);

/** 9:00 on the next day, as an IST string. */
export const reminderTomorrow = (now: Date) =>
  `${new Date(now.getTime() + IST_OFFSET_MS + 24 * 60 * 60_000).toISOString().slice(0, 10)}T${REMINDER_HOUR.task}`;

/** due and the result are IST strings. A date with no time gets a default hour. */
export function reminderFor(due: string | null, deadline: boolean, now: Date): string | null {
  if (!due) return null;
  if (due.length > 10) return due;
  const ist = (time: number) => new Date(time + IST_OFFSET_MS).toISOString().slice(0, 16);
  const hours = deadline
    ? [REMINDER_HOUR.deadline, REMINDER_HOUR.late]
    : [REMINDER_HOUR.task, REMINDER_HOUR.deadline, REMINDER_HOUR.late];
  const next = hours.map((h) => `${due}T${h}`).find((at) => at > ist(now.getTime()));
  return next ?? ist(now.getTime() + SOON_MS);
}
