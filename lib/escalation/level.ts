import { TIMING } from "./rules";

export type Level = "none" | "due" | "faded" | "grey";

/** How long a reminder has been ignored. Worked out from the time, so it is right even after the app was closed. */
export function levelOf(remindAt: Date | null, now: Date): Level {
  if (!remindAt || remindAt > now) return "none";
  const minutes = (now.getTime() - remindAt.getTime()) / 60_000;
  if (minutes >= TIMING.greyAfter) return "grey";
  return minutes >= TIMING.fadeAfter ? "faded" : "due";
}
