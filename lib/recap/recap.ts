import type { Reason } from "@/lib/escalation/rules";

/** The weekly look back. Everything is counted from what the user did, so no model is involved. */
export const RECAP_DAYS = 7;

/** One time a task was ignored until the app asked why, and what became of the answer. */
export type Stuck = {
  reason: Reason;
  /** The small step the user approved. */
  step: "done" | "open" | null;
  /** The drafted message the user approved. */
  message: "sent" | "unsent" | null;
  /** True when the only change was a new reminder time. */
  moved: boolean;
  /** True when the ignored task itself is now done. */
  finished: boolean;
};

export const WAYS = ["together", "message", "step", "time"] as const;
export type Way = (typeof WAYS)[number];

export type Week = {
  finished: number;
  stuck: Stuck[];
  /** Five-minute sessions that ended. It helped if the user finished, or wanted five minutes more. */
  sessions: { helped: boolean }[];
};

export type RecapView = {
  headline: string;
  finished: number;
  stuck: number;
  /** Most common first. */
  reasons: { reason: Reason; label: string; count: number }[];
  /** Best first. Only what the user tried. */
  ways: { way: Way; label: string; worked: number; tried: number }[];
  /** What Ishita says, in order. */
  lines: string[];
  tip: string;
};

const REASON: Record<Reason, { label: string; noun: string; headline: string; tip: string }> = {
  boring: { label: "It's boring", noun: "boredom", headline: "Boredom got in the way", tip: "Next week, when something feels dull, do just 5 minutes of it with me." },
  confused: { label: "Not sure where to start", noun: "not knowing where to start", headline: "Starting was the hard part", tip: "Next week, when a task feels too big, tell me. I'll find one tiny first step." },
  no_time: { label: "No time", noun: "having no time", headline: "Time was tight", tip: "Next week, on a busy day, do a 10 minute version instead of skipping it." },
  scared: { label: "Nervous about it", noun: "nerves", headline: "Nerves got in the way", tip: "Next week, when a message feels scary, let me write the first draft." },
  other: { label: "Something else", noun: "no clear reason", headline: "Some things just got stuck", tip: "Next week, if a task doesn't matter any more, drop it. That's allowed." },
};
const WAY: Record<Way, { label: string; noun: string }> = {
  together: { label: "5 minutes together", noun: "5 minutes together" },
  message: { label: "Sending the drafted message", noun: "sending the message we drafted" },
  step: { label: "A smaller step", noun: "a smaller step" },
  time: { label: "A new reminder time", noun: "a new reminder time" },
};

const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);

function howOften({ worked, tried }: { worked: number; tried: number }): string {
  if (tried === 1) return "It worked the one time you tried it.";
  return worked === tried ? `It worked ${tried === 2 ? "both" : `all ${tried}`} times.` : `It worked ${worked} out of ${tried} times.`;
}

function countWays({ stuck, sessions }: Week) {
  const outcomes: Record<Way, boolean[]> = {
    together: sessions.map((s) => s.helped),
    message: stuck.flatMap((s) => (s.message ? [s.message === "sent"] : [])),
    step: stuck.flatMap((s) => (s.step ? [s.step === "done"] : [])),
    time: stuck.flatMap((s) => (s.moved ? [s.finished] : [])),
  };
  return WAYS.map((way) => ({
    way, label: WAY[way].label, worked: outcomes[way].filter(Boolean).length, tried: outcomes[way].length,
  }))
    .filter((w) => w.tried > 0)
    .sort((a, b) => b.worked - a.worked || a.tried - b.tried);
}

export function recapOf(week: Week): RecapView {
  const counts = new Map<Reason, number>();
  for (const { reason } of week.stuck) counts.set(reason, (counts.get(reason) ?? 0) + 1);
  const reasons = [...counts].map(([reason, count]) => ({ reason, label: REASON[reason].label, count })).sort((a, b) => b.count - a.count);
  const ways = countWays(week);
  const best = ways.find((w) => w.worked > 0);
  const stuck = week.stuck.length;
  const base = { finished: week.finished, stuck, reasons, ways };

  const lines = [week.finished ? `You finished ${week.finished} ${week.finished === 1 ? "task" : "tasks"} this week.` : "Nothing is ticked off this week yet."];
  const worked = best && `What worked best was ${WAY[best.way].noun}. ${howOften(best)}`;

  if (!stuck) {
    if (week.finished) lines.push("And nothing got you stuck.");
    if (worked) lines.push(worked);
    return {
      ...base, lines,
      headline: week.finished ? "A smooth week!" : "A fresh start",
      tip: week.finished ? "Next week, do more of the same. I'm proud of you." : "Next week, pick one small thing and tell me when. I'll remind you.",
    };
  }

  const top = reasons.filter((r) => r.count === reasons[0].count);
  const nouns = top.map((r) => REASON[r.reason].noun);
  if (reasons.length === 1) {
    lines.push(`You got stuck ${times(stuck)}. The reason was ${nouns[0]}${stuck === 1 ? "" : " every time"}.`);
  } else if (top.length === 1) {
    lines.push(`You got stuck ${times(stuck)}. What stopped you most was ${nouns[0]}, ${times(top[0].count)}.`);
  } else if (top.length === 2) {
    lines.push(`You got stuck ${times(stuck)}. It was a tie between ${nouns[0]} and ${nouns[1]}.`);
  } else {
    lines.push(`You got stuck ${times(stuck)}, for a different mix of reasons.`);
  }
  if (worked) lines.push(worked);
  else if (ways.length) lines.push("Nothing has clicked yet, and that's okay.");

  return {
    ...base, lines,
    headline: top.length === 1 ? REASON[top[0].reason].headline : "A mix of things got in the way",
    tip: best ? `Next week, when you feel stuck, try ${WAY[best.way].noun} first.` : REASON[top[0].reason].tip,
  };
}

/** Everything Ishita says. */
export const spokenRecap = (recap: RecapView) => [...recap.lines, recap.tip].join(" ");
