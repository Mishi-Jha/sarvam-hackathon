import { istNow } from "./format";
import { resolveWhen, withClock, type Resolved } from "./resolve";
import { WEEKDAYS, type When } from "./when";

/** How a task repeats, stored as text: "daily", "weekly:monday,friday" or "monthly:31". */
export type Repeat = { every: "daily" } | { every: "weekly"; days: number[] } | { every: "monthly"; date: number };

const DAY_MS = 24 * 60 * 60_000;

export function parseRepeat(text: string | null | undefined): Repeat | null {
  const [every, detail = ""] = (text ?? "").split(":");
  if (every === "daily") return { every };
  if (every === "weekly") {
    const days = detail.split(",").map((name) => WEEKDAYS.findIndex((w) => w === name)).filter((i) => i >= 0);
    return days.length ? { every, days: [...new Set(days)].sort((a, b) => a - b) } : null;
  }
  const date = Number(detail);
  return every === "monthly" && Number.isInteger(date) && date >= 1 && date <= 31 ? { every, date } : null;
}

export const repeatText = (repeat: Repeat) =>
  repeat.every === "daily" ? "daily"
  : repeat.every === "weekly" ? `weekly:${repeat.days.map((d) => WEEKDAYS[d]).join(",")}`
  : `monthly:${repeat.date}`;

const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / DAY_MS;
const isoDay = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10);

function falls(repeat: Repeat, n: number): boolean {
  if (repeat.every === "daily") return true;
  // 1970-01-01 was a Thursday, so +3 makes Monday 0.
  if (repeat.every === "weekly") return repeat.days.includes((n + 3) % 7);
  const date = new Date(n * DAY_MS);
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  // "31 tareekh" means the last day in a shorter month.
  return date.getUTCDate() === Math.min(repeat.date, last);
}

/** The first time from this IST day on that is still ahead. time is "HH:mm", or "" for a day without a time. */
export function firstOn(repeat: Repeat, from: string, time: string, now: Date): string {
  const current = istNow(now.getTime());
  let n = Math.max(dayNumber(from), dayNumber(current.slice(0, 10)));
  if (time && `${isoDay(n)}T${time}` <= current) n++;
  while (!falls(repeat, n)) n++;
  return isoDay(n) + (time && `T${time}`);
}

/** The time after this one. Days that were missed are skipped, so an ignored habit never piles up. */
export const nextAfter = (repeat: Repeat, due: string, now: Date) =>
  firstOn(repeat, isoDay(dayNumber(due.slice(0, 10)) + 1), due.slice(11), now);

const REPEAT_WORDS = /\b(roz|roj|rozana|rozaana|har|daily|every|each|weekly|monthly|weekdays?|weekends?|regularly|always|hamesha)\b|रोज|हर |हमेशा|प्रतिदिन/i;

/** True when the user may mean something regular. Only then does the model hear about repeating, because it plans worse when it does. */
export const mayRepeat = (text: string) => REPEAT_WORDS.test(text.normalize("NFD"));

export type SaidRepeat = { repeats?: "daily" | "weekly" | "monthly" | "other"; repeat_on?: readonly (typeof WEEKDAYS)[number][]; when?: When };

/** Turns "roz subah" or "har Monday" into a rule and its first date. A null rule is a pattern the app can't repeat. */
export function resolveRepeat({ repeats, repeat_on, when: heard }: SaidRepeat, now: Date): { repeat: string; due: Resolved } | null {
  if (!repeats || repeats === "other") return null;
  const when = heard && withClock(heard);
  const today = istNow(now.getTime()).slice(0, 10);
  if (when?.unsure) return { repeat: "", due: { ok: false, reason: "unsure" } };
  // Only the clock time matters here. The day comes from the rule.
  const clock = when && (when.hour !== undefined || when.part) ? resolveWhen({ ...when, day: "none", before: undefined }, now) : null;
  const time = clock?.ok ? clock.due.slice(11) : "";

  let rule: Repeat | null = { every: "daily" };
  if (repeats === "weekly") {
    const named = repeat_on?.length ? repeat_on : WEEKDAYS.filter((w) => w === when?.day);
    rule = parseRepeat(`weekly:${named.join(",")}`);
  } else if (repeats === "monthly") {
    rule = parseRepeat(`monthly:${when?.day === "month_end" ? 31 : (when?.day_of_month ?? "")}`);
  }
  if (!rule) return { repeat: "", due: { ok: false, reason: "vague" } };

  // "Kal se roz" starts tomorrow. Any other day already is the rule.
  const starts = repeats === "daily" && when && ["kal", "parso", "tomorrow", "in_days", "month_day", ...WEEKDAYS].includes(when.day);
  const start = starts ? resolveWhen({ phrase: when.phrase, day: when.day, days: when.days, day_of_month: when.day_of_month, month: when.month, next_week: when.next_week, direction: "future" }, now) : null;
  return { repeat: repeatText(rule), due: { ok: true, due: firstOn(rule, start?.ok ? start.due.slice(0, 10) : today, time, now) } };
}

const SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n > 10 && n < 14 ? 0 : n % 10] ?? "th"}`;

/** "Every day", "Every Mon, Wed" or "Every month on the 5th". */
export function describeRepeat(text: string | null | undefined): string | null {
  const repeat = parseRepeat(text);
  if (!repeat) return null;
  if (repeat.every === "monthly") return repeat.date === 31 ? "Last day of every month" : `Every month on the ${ordinal(repeat.date)}`;
  if (repeat.every === "daily" || repeat.days.length === 7) return "Every day";
  const days = repeat.days.join();
  return days === "0,1,2,3,4" ? "Every weekday" : days === "5,6" ? "Every weekend" : `Every ${repeat.days.map((d) => SHORT[d]).join(", ")}`;
}
