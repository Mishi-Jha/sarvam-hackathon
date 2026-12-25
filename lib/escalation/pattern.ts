import { partOfDay, type PartOfDay } from "@/lib/dates/part-of-day";
import { PATTERN, RULES, type Reason } from "./rules";

export type Pattern = { count: number; time: string; message: string };

const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;
const NAMES: Partial<Record<Reason, string>> = { boring: "it's boring", no_time: "you have no time" };

/** The part of the day that appears most, or null when there is too little to go on. */
function usual(hours: number[], atLeast: number): PartOfDay | null {
  const counts = new Map<PartOfDay, number>();
  for (const hour of hours) counts.set(partOfDay(hour), (counts.get(partOfDay(hour)) ?? 0) + 1);
  const [best] = [...counts].sort((a, b) => b[1] - a[1]);
  return best && best[1] >= atLeast && best[1] > hours.length / 2 ? best[0] : null;
}

/**
 * Notices when the same reason keeps coming back, and suggests another time of day.
 * ignoredHours: when the reminders behind this reason came, including this one.
 * finishedHours: when the user ticked tasks off lately.
 */
export function findPattern(reason: Reason, ignoredHours: number[], finishedHours: number[]): Pattern | null {
  const count = ignoredHours.length;
  if (!RULES[reason].tryAnotherTime || count < PATTERN.repeats) return null;
  const ignored = usual(ignoredHours, 2);
  const finished = usual(finishedHours, PATTERN.finished);
  const opening = `That's the ${ordinal(count)} time you've said ${NAMES[reason]}.`;

  // Suggesting the time that keeps failing would show nothing was learned.
  if (finished && finished !== ignored) {
    const when = finished === "night" ? "at night" : `in the ${finished}`;
    return { count, time: PATTERN.times[finished], message: `${opening} You finish most things ${when}, so let's try then.` };
  }
  if (!ignored) return null;
  const next = ignored === "morning" ? "evening" : "morning";
  const failing = ignored === "night" ? "Night" : ignored[0].toUpperCase() + ignored.slice(1);
  return { count, time: PATTERN.times[next], message: `${opening} ${failing} reminders aren't working, so let's try the ${next}.` };
}
