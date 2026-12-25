import { formatDue, isLate, todayIst } from "@/lib/dates/format";
import type { TaskAction, TaskView } from "@/lib/runs/types";
import { CheckIcon } from "./icons";

type OnAction = (id: string, action: TaskAction) => void;

export function ReminderCard({ task, onAction }: { task: TaskView; onAction: OnAction }) {
  return (
    <section className="rounded-3xl bg-sun p-5">
      <p className="text-sm font-semibold">Iska time ho gaya</p>
      <h2 className="mt-0.5 font-display text-2xl font-bold leading-snug [overflow-wrap:anywhere]">{task.title}</h2>
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={() => onAction(task.id, "done")} className="min-h-12 flex-1 whitespace-nowrap rounded-full bg-ink px-5 font-bold text-white">
          Ho gaya
        </button>
        <button onClick={() => onAction(task.id, "snooze")} className="min-h-12 flex-1 whitespace-nowrap rounded-full border-2 border-ink px-5 font-bold">
          1 ghante baad
        </button>
      </div>
    </section>
  );
}

function Row({ task, onAction }: { task: TaskView; onAction: OnAction }) {
  const done = task.status === "done";
  const late = !done && task.due !== null && isLate(task.due);
  return (
    <li className="flex items-start gap-1">
      <button
        onClick={() => onAction(task.id, done ? "undo" : "done")}
        aria-pressed={done}
        aria-label={`${task.title}: ${done ? "wapas list mein lao" : "ho gaya"}`}
        className="-ml-2.5 grid size-12 shrink-0 place-items-center"
      >
        <span className={`grid size-7 place-items-center rounded-full border-2 ${done ? "border-leaf bg-leaf text-white" : "border-ink/40"}`}>
          {done && <CheckIcon className="size-4" />}
        </span>
      </button>
      <div className="min-w-0 flex-1 border-b border-line py-2.5">
        <p className={`text-lg leading-snug [overflow-wrap:anywhere] ${done ? "text-muted line-through" : "font-semibold"}`}>{task.title}</p>
        {!done && task.due && (
          <p className={`text-sm ${late ? "font-semibold text-danger" : "text-muted"}`}>
            {formatDue(task.due)}{late && ", reh gaya"}
          </p>
        )}
      </div>
    </li>
  );
}

export function TaskGroups({ tasks, onAction }: { tasks: TaskView[]; onAction: OnAction }) {
  const today = todayIst();
  const pending = tasks.filter((t) => t.status === "pending");
  const groups: [string, TaskView[]][] = [
    ["Aaj", pending.filter((t) => t.due && t.due.slice(0, 10) <= today)],
    ["Aage", pending.filter((t) => t.due && t.due.slice(0, 10) > today)],
    ["Bina date ke", pending.filter((t) => !t.due)],
    ["Ho gaye", tasks.filter((t) => t.status === "done")],
  ];
  return groups.map(([name, items]) =>
    items.length ? (
      <section key={name}>
        <h2 className="font-display text-lg font-bold text-muted">{name}</h2>
        <ul>{items.map((t) => <Row key={t.id} task={t} onAction={onAction} />)}</ul>
      </section>
    ) : null,
  );
}
