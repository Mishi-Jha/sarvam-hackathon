const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", ...options });

const dayFormat = format({ weekday: "short", day: "numeric", month: "short" });
const timeFormat = format({ hour: "numeric", minute: "2-digit", hour12: true });
const isoDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" });

export const todayIst = () => isoDay.format(new Date());

export const formatTime = (due: string) => timeFormat.format(new Date(`${due}:00+05:30`));

const DAY_MS = 24 * 60 * 60_000;

/** "Today, 9:00 pm", "Tomorrow" or "Sun, 27 Dec". */
export function formatDue(due: string): string {
  const day = due.slice(0, 10);
  const start = new Date(`${day}T00:00:00+05:30`);
  const tomorrow = isoDay.format(new Date(Date.now() + DAY_MS));
  const label = day === todayIst() ? "Today" : day === tomorrow ? "Tomorrow" : dayFormat.format(start);
  return due.length > 10 ? `${label}, ${formatTime(due)}` : label;
}

/** Date-only tasks are late once the day is over. */
export function isLate(due: string): boolean {
  return due.length > 10 ? new Date(`${due}:00+05:30`).getTime() < Date.now() : due < todayIst();
}

/** An instant as an IST string that can be compared with due and remindAt. */
export const istNow = (now: number) => new Date(now + 330 * 60_000).toISOString().slice(0, 16);
