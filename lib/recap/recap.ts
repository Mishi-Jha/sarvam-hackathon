import type { Reason } from "@/lib/escalation/rules";

/** The weekly look back. Everything is counted from what the user did, so no model is involved. */
export const RECAP_DAYS = 7;

/** One time a task was ignored until the app asked why, and what became of the answer. */
export type Stuck = {
  reason: Reason;
  /** What happened to the small step, the drafted message or the new reminder time that the user approved. */
  step: Outcome | null;
  message: Outcome | null;
  time: Outcome | null;
};

/** waiting: its reminder has not come yet, so it is too early to say. */
export type Outcome = "worked" | "failed" | "waiting";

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
  ways: { way: Way; label: string; worked: number; /** Without the ones still waiting. */ tried: number; waiting: number }[];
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

/** Said while a suggestion still has time, so the tip never offers something the user has just been given. */
const WAITING_TIP: Record<Way, string> = {
  message: "Your message is ready. Sending it is the last step.",
  step: "Your smaller step is ready. Do just that one, and see how it feels.",
  time: "Your new reminder is set. When it comes, start with just 5 minutes.",
  together: "",
};
/** What each reason's tip suggests, to avoid repeating one that has just not worked. */
const SUGGESTS: Partial<Record<Reason, Way>> = { boring: "together", confused: "step", no_time: "step", scared: "message" };
const TRY_TOGETHER = "Next week, try 5 minutes together with me. You can stop after that.";
const TELL_ME = "Next week, when you get stuck, tell me sooner. We'll find another way.";

const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);

function howOften({ worked, tried }: { worked: number; tried: number }): string {
  if (tried === 1) return "It worked the one time you tried it.";
  return worked === tried ? `It worked ${tried === 2 ? "both" : `all ${tried}`} times.` : `It worked ${worked} out of ${tried} times.`;
}

function countWays({ stuck, sessions }: Week) {
  const outcomes: Record<Way, Outcome[]> = {
    together: sessions.map((s) => (s.helped ? "worked" : "failed")),
    message: stuck.flatMap((s) => s.message ?? []),
    step: stuck.flatMap((s) => s.step ?? []),
    time: stuck.flatMap((s) => s.time ?? []),
  };
  const count = (way: Way, outcome: Outcome) => outcomes[way].filter((o) => o === outcome).length;
  return WAYS.map((way) => ({
    way, label: WAY[way].label, worked: count(way, "worked"), tried: count(way, "worked") + count(way, "failed"), waiting: count(way, "waiting"),
  }))
    .filter((w) => w.tried + w.waiting > 0)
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
  else if (ways.some((w) => w.tried)) lines.push("Nothing has clicked yet, and that's okay.");

  const waiting = ways.find((w) => w.waiting > 0);
  const suggested = SUGGESTS[top[0].reason];
  const alreadyTried = (way?: Way) => ways.some((w) => w.way === way);
  const tip = waiting ? WAITING_TIP[waiting.way]
    : best ? `Next week, when you feel stuck, try ${WAY[best.way].noun} first.`
    : !alreadyTried(suggested) ? REASON[top[0].reason].tip
    : alreadyTried("together") ? TELL_ME : TRY_TOGETHER;

  return {
    ...base, lines,
    headline: top.length === 1 ? REASON[top[0].reason].headline : "A mix of things got in the way",
    tip,
  };
}

/** Everything Ishita says. */
export const spokenRecap = (recap: RecapView) => [...recap.lines, recap.tip].join(" ");
