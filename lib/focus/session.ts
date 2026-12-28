/** A short work session that Ishita does with the user. No server code here, because the screen uses it too. */
export const FOCUS_MS = 5 * 60_000;

export const FOCUS_PARTS = ["start", "half", "end"] as const;
export type FocusPart = (typeof FOCUS_PARTS)[number];

export const focusPart = (elapsedMs: number): FocusPart =>
  elapsedMs >= FOCUS_MS ? "end" : elapsedMs >= FOCUS_MS / 2 ? "half" : "start";

/** Shown on screen and spoken. */
export const FOCUS_LINES: Record<FocusPart, { title: string; line: string }> = {
  start: { title: "Let's do it together", line: "Just five minutes, and I'm right here. Open what you need and begin with the smallest bit." },
  half: { title: "Halfway there!", line: "You've already done the hardest part, which is starting. Keep going, I'm still with you." },
  end: { title: "That's five minutes!", line: "You showed up, and that counts. How did it go?" },
};

/** The title and line as one spoken text. */
export const spokenFocus = ({ title, line }: { title: string; line: string }) => `${title.replace(/!$/, "")}. ${line}`;

/** Time left as 4:59. */
export function timeLeft(elapsedMs: number): string {
  const seconds = Math.ceil(Math.max(0, FOCUS_MS - elapsedMs) / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
