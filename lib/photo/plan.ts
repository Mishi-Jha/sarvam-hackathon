import type { PlanItem } from "@/lib/agent/plan";
import { istNow } from "@/lib/dates/format";
import { resolveWhen } from "@/lib/dates/resolve";
import { WEEKDAYS } from "@/lib/dates/when";
import { registry } from "@/lib/tools/registry";
import { formatRupees } from "@/lib/upi/upi";
import type { Page, PageTask } from "./page";

const DAY_MS = 24 * 60 * 60_000;
const two = (n: number) => String(n).padStart(2, "0");

function isoDay(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 ? date.toISOString().slice(0, 10) : null;
}

/** Without a printed year, "31 December" means the one nearest to today, which may have just passed. */
function nearest(month: number, day: number, today: string): string | null {
  const year = Number(today.slice(0, 4));
  const away = (iso: string) => Math.abs(Date.parse(iso) - Date.parse(today)) / DAY_MS;
  const days = [year - 1, year, year + 1].flatMap((y) => isoDay(y, month, day) ?? []);
  return days.sort((a, b) => away(a) - away(b))[0] ?? null;
}

/** The due date of one row, with a note when the user should look at the page again. */
export function pageDue(task: PageTask, now: Date): { due: string | null; note: string | null } {
  const printed = task.date_text ? `The page says "${task.date_text}".` : null;
  const today = istNow(now.getTime()).slice(0, 10);
  const time = task.hour == null ? "" : `T${two(task.hour)}:${two(task.minute ?? 0)}`;

  let day: string | null = null;
  let note: string | null = null;
  if (task.day && task.month) {
    day = task.year ? isoDay(task.year, task.month, task.day) : nearest(task.month, task.day, today);
  } else {
    const weekday = WEEKDAYS.find((w) => w === task.weekday?.toLowerCase());
    const found = weekday && resolveWhen({ phrase: task.date_text ?? weekday, day: weekday }, now);
    if (found && found.ok) {
      day = found.due.slice(0, 10);
      note = `${printed ?? "The page gives only a weekday."} Check the date.`;
    }
  }

  if (!day) return { due: null, note: printed && `${printed} Set the date yourself.` };
  const due = day + time;
  if (due < istNow(now.getTime()).slice(0, due.length)) {
    return { due: null, note: `${printed ?? "The page has an old date."} That has passed.` };
  }
  return { due, note };
}

/** Turns a page into the same plan as a spoken message. Only new tasks can come from a page. */
export function planFromPage(page: Page, now: Date): PlanItem[] {
  const tool = registry.get("create_task")!;
  const seen = new Set<string>();
  return page.tasks.flatMap((task): PlanItem[] => {
    const title = task.amount ? `${task.action} (${formatRupees(task.amount)})` : task.action;
    const { due, note } = pageDue(task, now);
    const key = `${title.toLowerCase()} ${due}`;
    const args = tool.schema.safeParse({ title });
    if (!args.success || seen.has(key)) return [];
    seen.add(key);
    return [{
      tool: tool.name, args: args.data as Record<string, unknown>, title, due, note,
      // An office may close before the evening, so the reminder comes in the morning.
      deadline: false,
      taskId: null, requiresApproval: tool.requiresApproval, payee: null,
    }];
  });
}
