import { TIMING } from "./rules";

export type Level = "none" | "due" | "faded" | "grey" | "fresh";

const MINUTE_MS = 60_000;
/** A date without a time lasts until the end of that day. */
const endOf = (due: string) => Date.parse(`${due.length > 10 ? due : `${due}T23:59`}+05:30`);

/** How long a reminder has been ignored. Worked out from the time, so it is right even after the app was closed. */
export function levelOf(remindAt: Date | null, now: Date, /** An IST string. */ due: string | null = null): Level {
  if (!remindAt || remindAt > now) return "none";
  const minutes = (now.getTime() - remindAt.getTime()) / MINUTE_MS;
  // A task that is days late counts too, however often its reminder was moved.
  const late = due ? (now.getTime() - endOf(due)) / MINUTE_MS : 0;
  if (Math.max(minutes, late) >= TIMING.freshAfter) return "fresh";
  if (minutes >= TIMING.greyAfter) return "grey";
  return minutes >= TIMING.fadeAfter ? "faded" : "due";
}
