import { isDeadline } from "@/lib/dates/reminder";
import type { AskReason } from "@/lib/dates/resolve";
import type { When } from "@/lib/dates/when";
import type { Language } from "@/lib/language/detect";
import { phrases } from "@/lib/language/phrases";
import { registry } from "@/lib/tools/registry";
import { findContact, type Contact } from "@/lib/upi/upi";
import type { PlannedCall } from "./understand";

export type OpenTask = { id: string; title: string };
export type Question = { text: string; options: string[]; /** Asks for the UPI ID of this person. */ addContact?: string };

export type PlanItem = {
  tool: string;
  args: Record<string, unknown>;
  title: string;
  due: string | null;
  /** How it repeats, such as "daily". */
  repeat?: string | null;
  /** Changes the default reminder time. */
  deadline: boolean;
  taskId: string | null;
  requiresApproval: boolean;
  /** Who to pay. Always a saved contact. */
  payee: Contact | null;
  /** What the user will do it right after. */
  after?: string | null;
  /** The treat the user picked for finishing it. */
  reward?: string | null;
  note: string | null;
};

const normalise = (text: string) => text.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();

function findTask(reference: string, tasks: OpenTask[]): OpenTask[] {
  const wanted = normalise(reference);
  const exact = tasks.filter((t) => normalise(t.title) === wanted);
  if (exact.length) return exact;
  return tasks.filter((t) => {
    const title = normalise(t.title);
    return title.includes(wanted) || wanted.includes(title);
  });
}

/** The buttons stay in English, like the rest of the app. */
function askWhen(reason: AskReason, title: string, when: When, language: Language): Question {
  const say = phrases(language);
  switch (reason) {
    case "kal_parso_direction":
      return when.day === "parso"
        ? { text: say.parso(title), options: ["Day after tomorrow", "Day before yesterday"] }
        : { text: say.kal(title), options: ["Tomorrow", "Yesterday"] };
    case "in_past":
      return { text: say.past(title), options: ["Today", "Tomorrow", "Keep it without a date"] };
    case "unsure":
      return { text: say.unsure(title, when.phrase), options: ["Yes, that works", "Keep it without a time"] };
    case "invalid_date":
      return { text: say.badDate(title), options: [] };
    case "vague":
      return { text: say.whichDay(title), options: ["Today", "Tomorrow", "Keep it without a date"] };
  }
}

/**
 * The one item to tie to an everyday moment: a single new task, or an ignored task that is coming back later.
 * Not a small step, which starts right away, nor a check-in after a message. Asking about every task on a long list would be a form.
 */
export function needsMoment(plan: PlanItem[], blocked: boolean): number {
  if (blocked) return plan.some((i) => i.tool === "draft_message") ? -1 : plan.findIndex((i) => i.tool === "set_reminder");
  return plan.length === 1 && plan[0].tool === "create_task" ? 0 : -1;
}

/** Turns validated calls into a plan, or the first question that blocks it. */
export function buildPlan(
  calls: PlannedCall[],
  tasks: OpenTask[],
  contacts: Contact[] = [],
  language: Language = "en",
): { plan: PlanItem[]; question: Question | null } {
  const say = phrases(language);
  const plan: PlanItem[] = [];
  for (const { tool: name, args, due, repeat } of calls) {
    const tool = registry.get(name)!;
    let target: OpenTask | null = null;

    if (typeof args.task === "string") {
      if (!tasks.length) {
        return { plan: [], question: { text: say.noTasks, options: [] } };
      }
      const found = findTask(args.task, tasks);
      if (found.length !== 1) {
        const choices = (found.length ? found : tasks).slice(0, 4).map((t) => t.title);
        return { plan: [], question: { text: say.whichTask, options: [...new Set(choices)] } };
      }
      target = found[0];
    }

    let payee: Contact | null = null;
    if (name === "prepare_upi") {
      const spoken = String(args.contact);
      const { found, sure } = findContact(spoken, contacts);
      if (!found.length) {
        return { plan: [], question: { text: say.noUpi(spoken), options: [], addContact: spoken.slice(0, 60) } };
      }
      if (!sure) {
        return { plan: [], question: { text: say.whoToPay, options: [...found.slice(0, 4).map((c) => c.name), "Someone else"] } };
      }
      payee = found[0];
    }

    const title = String(payee?.name ?? target?.title ?? args.title ?? "Your tasks");
    if (due && !due.ok) {
      // "Har hafte" with no day: today or tomorrow would not answer that.
      if (args.repeats && due.reason === "vague") return { plan: [], question: { text: say.whichDay(title), options: [] } };
      return { plan: [], question: askWhen(due.reason, title, args.when as When, language) };
    }
    plan.push({
      tool: name,
      args,
      title,
      due: due?.due ?? null,
      repeat: repeat || null,
      deadline: args.when ? isDeadline((args.when as When).phrase) : false,
      taskId: target?.id ?? null,
      requiresApproval: tool.requiresApproval,
      payee,
      note: args.repeats === "other" ? "I can repeat things daily, weekly or monthly. This one is saved once." : null,
    });
  }
  return { plan, question: null };
}
