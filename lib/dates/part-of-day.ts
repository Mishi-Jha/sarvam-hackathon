export type PartOfDay = "morning" | "afternoon" | "evening" | "night";

/** The part of the day that an hour from 0 to 23 falls in. */
export function partOfDay(hour: number): PartOfDay {
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 20) return "evening";
  return "night";
}
