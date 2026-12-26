import type { OpenTask, PlanItem, Question } from "@/lib/agent/plan";
import { istNow } from "@/lib/dates/format";
import { reminderFor } from "@/lib/dates/reminder";
import { resolveWhen } from "@/lib/dates/resolve";
import type { Language } from "@/lib/language/detect";
import { phrases } from "@/lib/language/phrases";
import type { Diagnosis } from "./diagnose";
import { CHECK_IN_MINUTES, ORIGINAL_REMINDER_AT, RULES } from "./rules";

const MINUTE_MS = 60_000;
const DAY_MS = 1440 * MINUTE_MS;

const dayAfter = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) + DAY_MS).toISOString().slice(0, 10);

function startTime(start: { inMinutes: number } | { at: string }, now: Date): string {
  if ("inMinutes" in start) return istNow(now.getTime() + start.inMinutes * MINUTE_MS);
  const current = istNow(now.getTime());
  const today = `${current.slice(0, 10)}T${start.at}`;
  return today > current ? today : `${dayAfter(current.slice(0, 10))}T${start.at}`;
}

const item = (tool: string, task: OpenTask, args: Record<string, unknown>, due: string | null): PlanItem => ({
  tool, args, title: task.title, due, deadline: false, taskId: task.id, requiresApproval: true, payee: null, note: null,
});

/**
 * Applies the rule for the reason. The original task is never replaced, only moved, so doing
 * the small step does not make the real task disappear.
 */
export function propose(
  diagnosis: Diagnosis,
  task: OpenTask,
  now: Date,
  alreadyAsked: boolean,
  /** A better time of day for the original task, when a pattern was found. */
  betterTime: string = ORIGINAL_REMINDER_AT,
  language: Language = "en",
): { plan: PlanItem[]; question: Question | null } {
  if (diagnosis.action !== "keep") {
    const status = diagnosis.action === "done" ? "done" : "cancelled";
    return { plan: [item("update_task", task, { task: task.title, status }, null)], question: null };
  }

  const rule = RULES[diagnosis.reason];
  // Someone who says when they will do it needs a new reminder, not a smaller task.
  const said = diagnosis.when ? resolveWhen({ ...diagnosis.when, direction: "future" }, now) : null;
  const theirTime = said?.ok ? reminderFor(said.due, false, now) : null;
  const morningAfter = (day: string) => `${dayAfter(day)}T${betterTime}`;
  const today = istNow(now.getTime()).slice(0, 10);
  // The message is the way past the fear, so sending it now is the next step. The task itself comes back
  // soon to check, unless they named a time for it.
  if (rule.draftsMessage && diagnosis.draft) {
    const { to, text } = diagnosis.draft;
    return {
      plan: [
        { ...item("draft_message", task, { to, text }, null), title: to },
        item("set_reminder", task, { task: task.title }, theirTime ?? startTime({ inMinutes: CHECK_IN_MINUTES }, now)),
      ],
      question: null,
    };
  }
  if (theirTime) {
    return { plan: [item("set_reminder", task, { task: task.title }, theirTime)], question: null };
  }
  if (rule.askFirst && !alreadyAsked) {
    return { plan: [], question: { text: phrases(language).stillImportant, options: rule.askFirst } };
  }

  const plan: PlanItem[] = [];
  let lastDay = today;
  if (rule.smallStep && diagnosis.small_step) {
    const due = startTime(rule.start, now);
    const step = { ...item("create_task", task, { title: diagnosis.small_step }, due), title: diagnosis.small_step, taskId: null };
    plan.push(step);
    lastDay = due.slice(0, 10);
  }
  plan.push(item("set_reminder", task, { task: task.title }, morningAfter(lastDay)));
  return { plan, question: null };
}
