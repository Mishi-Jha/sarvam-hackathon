import { isDeadline } from "@/lib/dates/reminder";
import type { AskReason } from "@/lib/dates/resolve";
import type { When } from "@/lib/dates/when";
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
  /** Changes the default reminder time. */
  deadline: boolean;
  taskId: string | null;
  requiresApproval: boolean;
  /** Who to pay. Always a saved contact. */
  payee: Contact | null;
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

function askWhen(reason: AskReason, title: string, when: When): Question {
  switch (reason) {
    case "kal_parso_direction":
      return when.day === "parso"
        ? { text: `"${title}": did you mean the day after tomorrow or the day before yesterday?`, options: ["Day after tomorrow", "Day before yesterday"] }
        : { text: `"${title}": did you mean tomorrow or yesterday?`, options: ["Tomorrow", "Yesterday"] };
    case "in_past":
      return { text: `"${title}": that time has passed. When should it be?`, options: ["Today", "Tomorrow", "Keep it without a date"] };
    case "unsure":
      return { text: `"${title}": should I go with "${when.phrase}"?`, options: ["Yes, that works", "Keep it without a time"] };
    case "invalid_date":
      return { text: `"${title}": that date doesn't exist. What's the right one?`, options: [] };
    case "vague":
      return { text: `"${title}": which day?`, options: ["Today", "Tomorrow", "Keep it without a date"] };
  }
}

/** Turns validated calls into a plan, or the first question that blocks it. */
export function buildPlan(
  calls: PlannedCall[],
  tasks: OpenTask[],
  contacts: Contact[] = [],
): { plan: PlanItem[]; question: Question | null } {
  const plan: PlanItem[] = [];
  for (const { tool: name, args, due } of calls) {
    const tool = registry.get(name)!;
    let target: OpenTask | null = null;

    if (typeof args.task === "string") {
      if (!tasks.length) {
        return { plan: [], question: { text: "You have no open tasks yet. Want to add one?", options: [] } };
      }
      const found = findTask(args.task, tasks);
      if (found.length !== 1) {
        const choices = (found.length ? found : tasks).slice(0, 4).map((t) => t.title);
        return { plan: [], question: { text: "Which task do you mean?", options: [...new Set(choices)] } };
      }
      target = found[0];
    }

    let payee: Contact | null = null;
    if (name === "prepare_upi") {
      const spoken = String(args.contact);
      const { found, sure } = findContact(spoken, contacts);
      if (!found.length) {
        const text = `I don't have a UPI ID for ${spoken}. Add it once and I'll remember it.`;
        return { plan: [], question: { text, options: [], addContact: spoken.slice(0, 60) } };
      }
      if (!sure) {
        return { plan: [], question: { text: "Who do you want to pay?", options: [...found.slice(0, 4).map((c) => c.name), "Someone else"] } };
      }
      payee = found[0];
    }

    const title = String(payee?.name ?? target?.title ?? args.title ?? "Your tasks");
    if (due && !due.ok) {
      return { plan: [], question: askWhen(due.reason, title, args.when as When) };
    }
    plan.push({
      tool: name,
      args,
      title,
      due: due?.due ?? null,
      deadline: args.when ? isDeadline((args.when as When).phrase) : false,
      taskId: target?.id ?? null,
      requiresApproval: tool.requiresApproval,
      payee,
      note: args.repeats ? "Repeating isn't supported, so this is saved once." : null,
    });
  }
  return { plan, question: null };
}
