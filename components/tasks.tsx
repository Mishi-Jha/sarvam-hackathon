import { formatDue, isLate, istNow } from "@/lib/dates/format";
import type { TaskAction, TaskView } from "@/lib/runs/types";
import { CheckIcon } from "./icons";

type OnAction = (id: string, action: TaskAction) => void;

export function ReminderCard({ task, onAction }: { task: TaskView; onAction: OnAction }) {
  return (
    <section className="rounded-3xl bg-sun p-5">
      <p className="font-semibold">It&apos;s time for this</p>
      <h2 className="mt-0.5 font-display text-2xl font-bold leading-snug [overflow-wrap:anywhere]">{task.title}</h2>
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={() => onAction(task.id, "done")} className="min-h-12 flex-1 whitespace-nowrap rounded-full bg-ink px-5 font-bold text-white">
          Done
        </button>
        <button onClick={() => onAction(task.id, "snooze")} className="min-h-12 flex-1 whitespace-nowrap rounded-full border-2 border-ink px-5 font-bold">
          In 1 hour
        </button>
      </div>
    </section>
  );
}

function Row({ task, now, onAction }: { task: TaskView; now: number; onAction: OnAction }) {
  const done = task.status === "done";
  const late = !done && task.due !== null && isLate(task.due, now);
  return (
    <li className="flex items-start gap-1">
      <button
        onClick={() => onAction(task.id, done ? "undo" : "done")}
        aria-pressed={done}
        aria-label={`${task.title}: ${done ? "move back to the list" : "mark as done"}`}
        className="-ml-2.5 grid size-12 shrink-0 place-items-center"
      >
        <span className={`grid size-7 place-items-center rounded-full border-2 ${done ? "border-leaf bg-leaf text-white" : "border-ink/40"}`}>
          {done && <CheckIcon className="size-4" />}
        </span>
      </button>
      <div className="min-w-0 flex-1 border-b border-line py-2.5">
        <p className={`text-lg leading-snug [overflow-wrap:anywhere] ${done ? "text-muted line-through" : "font-semibold"}`}>{task.title}</p>
        {!done && task.due && (
          <p className={late ? "font-semibold text-danger" : "text-muted"}>
            {late ? "Late: " : ""}{formatDue(task.due, now)}
          </p>
        )}
      </div>
    </li>
  );
}

export function TaskGroup({ name, tasks, now, onAction }: { name: string; tasks: TaskView[]; now: number; onAction: OnAction }) {
  if (!tasks.length) return null;
  return (
    <section>
      <h2 className="font-display text-xl font-bold">{name}</h2>
      <ul>{tasks.map((t) => <Row key={t.id} task={t} now={now} onAction={onAction} />)}</ul>
    </section>
  );
}

/** Splits tasks the way the screens show them. Late tasks count as today's. */
export function groupTasks(tasks: TaskView[], now: number) {
  const today = istNow(now).slice(0, 10);
  const pending = tasks.filter((t) => t.status === "pending");
  const day = (t: TaskView) => t.due?.slice(0, 10);
  return {
    today: pending.filter((t) => t.due && day(t)! <= today),
    upcoming: pending.filter((t) => t.due && day(t)! > today),
    undated: pending.filter((t) => !t.due),
    done: tasks.filter((t) => t.status === "done"),
  };
}
