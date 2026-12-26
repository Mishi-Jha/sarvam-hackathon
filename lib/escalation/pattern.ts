import { partOfDay, type PartOfDay } from "@/lib/dates/part-of-day";
import type { Language } from "@/lib/language/detect";
import { phrases } from "@/lib/language/phrases";
import { PATTERN, RULES, type Reason } from "./rules";

export type Pattern = { count: number; time: string; message: string };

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
export function findPattern(reason: Reason, ignoredHours: number[], finishedHours: number[], language: Language = "en"): Pattern | null {
  const count = ignoredHours.length;
  if (!RULES[reason].tryAnotherTime || count < PATTERN.repeats) return null;
  const ignored = usual(ignoredHours, 2);
  const finished = usual(finishedHours, PATTERN.finished);
  const say = phrases(language);
  const opening = say.again(count, reason === "no_time" ? "no_time" : "boring");

  // Suggesting the time that keeps failing would show nothing was learned.
  if (finished && finished !== ignored) {
    return { count, time: PATTERN.times[finished], message: `${opening} ${say.finishesThen(finished)}` };
  }
  if (!ignored) return null;
  const next = ignored === "morning" ? "evening" : "morning";
  return { count, time: PATTERN.times[next], message: `${opening} ${say.tryInstead(ignored, next)}` };
}
