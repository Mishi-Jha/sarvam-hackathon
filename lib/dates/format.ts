const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", ...options });

const dayFormat = format({ weekday: "short", day: "numeric", month: "short" });
const timeFormat = format({ hour: "numeric", minute: "2-digit", hour12: true });
const isoDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" });

export const todayIst = () => isoDay.format(new Date());

/** "Aaj, 9:00 pm" or "Sun, 27 Dec". Avoids "kal", which could mean either day. */
export function formatDue(due: string): string {
  const day = due.slice(0, 10);
  const label = day === todayIst() ? "Aaj" : dayFormat.format(new Date(`${day}T00:00:00+05:30`));
  return due.length > 10 ? `${label}, ${timeFormat.format(new Date(`${due}:00+05:30`))}` : label;
}

/** Date-only tasks are late once the day is over. */
export function isLate(due: string): boolean {
  return due.length > 10 ? new Date(`${due}:00+05:30`).getTime() < Date.now() : due < todayIst();
}
