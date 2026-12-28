/**
 * What KaamAI does when a task is ignored. This is the only file to edit to change the behaviour.
 * It has no server code, because the app uses the timing too.
 */

/** Minutes after a reminder with no action from the user. */
export const TIMING = {
  /** Level 1: the task's card fades. */
  fadeAfter: 30,
  /** Level 2: the whole app goes grey and Ishita asks what is in the way. */
  greyAfter: 60,
  /** Skipped for this long: no grey and no question. Ishita offers a fresh start. */
  freshAfter: 2 * 24 * 60,
};

export const itsTimeFor = (title: string) => `Hey, it's time for: ${title}. Shall we start now?`;
export const askWhatIsBlocking = (title: string) => `You've been putting this off: ${title}. What's stopping you?`;

/** Answers the user can tap instead of speaking. */
export const QUICK_ANSWERS = ["It's boring", "I have no time", "I don't know where to start", "I'm nervous about it"];

export const REASONS = ["boring", "confused", "no_time", "scared", "other"] as const;
export type Reason = (typeof REASONS)[number];

type Rule = {
  /** Tells the model when this reason fits. */
  means: string;
  /** Tells the model what small task to suggest. Null means no small task. */
  smallStep: string | null;
  /** True when a drafted message to someone can remove the block. It then replaces the small task. */
  draftsMessage?: boolean;
  /** True when hearing this reason again and again suggests the reminder comes at the wrong time of day. */
  tryAnotherTime?: boolean;
  /** When the small task is due: minutes from now, or the next time the clock shows this. */
  start: { inMinutes: number } | { at: string };
  /** When set, asks once if the task still matters before suggesting anything. These are the answers to tap. */
  askFirst: string[] | null;
};

export const RULES: Record<Reason, Rule> = {
  boring: {
    means: "The task is dull, tedious or unpleasant, but they know how to do it.",
    smallStep: "The same task for just 5 minutes, after which they may stop. Example: 'Work on the report for 5 minutes'.",
    tryAnotherTime: true,
    start: { inMinutes: 5 },
    askFirst: null,
  },
  confused: {
    means: "They say they do not know how to do the task or where to begin, or that it feels too big.",
    smallStep: "Only the very first physical action, doable in 2 minutes. Example: 'Open the report file and write the title'.",
    start: { inMinutes: 5 },
    askFirst: null,
  },
  no_time: {
    means: "They are busy, travelling, tired from work, or say they will do it at another time.",
    smallStep: "A 10 minute version of the task. Example: 'Spend 10 minutes on the report'.",
    tryAnotherTime: true,
    start: { at: "21:00" },
    askFirst: null,
  },
  scared: {
    means: "They are nervous, shy, embarrassed or afraid of someone's reaction, such as asking for more time, admitting a delay or making an awkward call.",
    smallStep: "Only if no message to anyone would help: one tiny, safe step. Example: 'Practise the first answer once'.",
    draftsMessage: true,
    start: { inMinutes: 5 },
    askFirst: null,
  },
  other: {
    means: "Anything else, such as not feeling like it, waiting for someone, or no clear reason. 'Pata nahi, bas aise hi' (don't know, just because) is this.",
    smallStep: null,
    start: { inMinutes: 5 },
    askFirst: ["Yes, move it to tomorrow", "No, drop it"],
  },
};

/** When the same reason keeps coming back. */
export const PATTERN = {
  /** Point it out from this many times. */
  repeats: 3,
  /** How far back to look. */
  days: 30,
  /** Finished tasks needed before trusting the time the user usually finishes things. */
  finished: 3,
  times: { morning: "08:00", afternoon: "14:00", evening: "18:00", night: "21:00" },
};

/** A drafted message is meant to go out now, so the app checks in this many minutes later, not tomorrow. */
export const CHECK_IN_MINUTES = 30;

/** The original task is kept, and its reminder moves to this time on the next day. */
export const ORIGINAL_REMINDER_AT = "09:00";
