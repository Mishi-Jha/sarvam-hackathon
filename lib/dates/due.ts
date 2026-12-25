/** Converts between IST due strings (YYYY-MM-DD or YYYY-MM-DDTHH:mm) and stored instants. */

const IST_OFFSET_MS = 330 * 60_000;
const DAY_MS = 24 * 60 * 60_000;

const instant = (due: string) =>
  new Date(`${due.length === 10 ? `${due}T00:00` : due}:00+05:30`);

export function isDue(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(value)) return false;
  const date = instant(value);
  // The round trip rejects dates such as 31 February.
  return !Number.isNaN(date.getTime()) && dueFromDb(date, value.length > 10) === value;
}

export function dueToDb(due: string | null): { dueAt: Date | null; dueHasTime: boolean } {
  return due ? { dueAt: instant(due), dueHasTime: due.length > 10 } : { dueAt: null, dueHasTime: false };
}

export function dueFromDb(dueAt: Date, hasTime: boolean): string {
  return new Date(dueAt.getTime() + IST_OFFSET_MS).toISOString().slice(0, hasTime ? 16 : 10);
}

/** The whole IST day containing due. */
export function dayRange(due: string): { gte: Date; lt: Date } {
  const start = instant(due.slice(0, 10));
  return { gte: start, lt: new Date(start.getTime() + DAY_MS) };
}
