const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", ...options });

const dayFormat = format({ weekday: "short", day: "numeric", month: "short" });
const timeFormat = format({ hour: "numeric", minute: "2-digit", hour12: true });

const MINUTE_MS = 60_000;
const DAY_MS = 1440 * MINUTE_MS;

/** An instant as an IST string that can be compared with due and remindAt. */
export const istNow = (now: number) => new Date(now + 330 * MINUTE_MS).toISOString().slice(0, 16);

export const formatTime = (due: string) => timeFormat.format(new Date(`${due}:00+05:30`));

/** "Today, 9:00 pm", "Tomorrow" or "Sun, 27 Dec". */
export function formatDue(due: string, now: number): string {
  const day = due.slice(0, 10);
  const label =
    day === istNow(now).slice(0, 10) ? "Today"
    : day === istNow(now + DAY_MS).slice(0, 10) ? "Tomorrow"
    : dayFormat.format(new Date(`${day}T00:00:00+05:30`));
  return due.length > 10 ? `${label}, ${formatTime(due)}` : label;
}

/** Date-only tasks are late once the day is over. */
export const isLate = (due: string, now: number) => due < istNow(now).slice(0, due.length);

/** "Sat, 26 Dec, 9:00 am", for the demo clock. */
export const formatClock = (now: number) => `${dayFormat.format(now)}, ${timeFormat.format(now)}`;
