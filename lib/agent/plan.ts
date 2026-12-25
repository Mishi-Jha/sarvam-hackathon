import { isDeadline } from "@/lib/dates/reminder";
import type { AskReason } from "@/lib/dates/resolve";
import type { When } from "@/lib/dates/when";
import { registry } from "@/lib/tools/registry";
import type { PlannedCall } from "./understand";

export type OpenTask = { id: string; title: string };
export type Question = { text: string; options: string[] };

export type PlanItem = {
  tool: string;
  args: Record<string, unknown>;
  title: string;
  due: string | null;
  /** Changes the default reminder time. */
  deadline: boolean;
  taskId: string | null;
  requiresApproval: boolean;
  available: boolean;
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
        ? { text: `"${title}": parso matlab aane wala ya beeta hua?`, options: ["Aane wala parso", "Beeta hua parso"] }
        : { text: `"${title}": kal matlab aane wala ya beeta hua?`, options: ["Aane wala kal", "Beeta hua kal"] };
    case "in_past":
      return { text: `"${title}": yeh time nikal chuka hai. Ab kab karna hai?`, options: ["Aaj", "Aane wala kal", "Bina date ke rakho"] };
    case "unsure":
      return { text: `"${title}": "${when.phrase}" pakka maan lun?`, options: ["Haan, pakka", "Bina time ke rakho"] };
    case "invalid_date":
      return { text: `"${title}": yeh date calendar mein nahi hai. Sahi date kya hai?`, options: [] };
    case "vague":
      return { text: `"${title}": kis din karna hai?`, options: ["Aaj", "Aane wala kal", "Bina date ke rakho"] };
  }
}

/** Turns validated calls into a plan, or the first question that blocks it. */
export function buildPlan(
  calls: PlannedCall[],
  tasks: OpenTask[],
): { plan: PlanItem[]; question: Question | null } {
  const plan: PlanItem[] = [];
  for (const { tool: name, args, due } of calls) {
    const tool = registry.get(name)!;
    let target: OpenTask | null = null;

    if (typeof args.task === "string") {
      if (!tasks.length) {
        return { plan: [], question: { text: "Abhi koi pending kaam nahi hai. Naya kaam batao?", options: [] } };
      }
      const found = findTask(args.task, tasks);
      if (found.length !== 1) {
        const choices = (found.length ? found : tasks).slice(0, 4).map((t) => t.title);
        return { plan: [], question: { text: "Kaunse kaam ki baat kar rahe ho?", options: [...new Set(choices)] } };
      }
      target = found[0];
    }

    const title = String(target?.title ?? args.title ?? args.contact ?? "Kaam ki list");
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
      available: tool.available,
      note: !tool.available
        ? "Yeh feature abhi ready nahi hai."
        : args.repeats
          ? "Abhi repeat nahi hota. Yeh sirf ek baar ke liye save hoga."
          : null,
    });
  }
  return { plan, question: null };
}
