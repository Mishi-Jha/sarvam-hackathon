import { formatDue, isLate, istNow } from "@/lib/dates/format";
import { partOfDay } from "@/lib/dates/part-of-day";
import { QUICK_ANSWERS } from "@/lib/escalation/rules";
import type { TaskAction, TaskView } from "@/lib/runs/types";
import { CheckIcon, PlayIcon } from "./icons";

type OnStart = (id: string) => void;
type OnAction = (id: string, action: TaskAction) => void;

type ReminderProps = {
  task: TaskView;
  /** Ignored for a while, so the card has lost its colour. */
  faded: boolean;
  /** Set on the task the app went grey for: asks what is in the way. */
  onAnswer?: (answer: string) => void;
  onAction: OnAction;
  onStart: OnStart;
};

export function ReminderCard({ task, faded, onAnswer, onAction, onStart }: ReminderProps) {
  const label = onAnswer ? "You've been putting this off" : faded ? "Still waiting for you" : "It's time for this";
  return (
    <section className={`rounded-3xl p-5 transition-colors duration-700 ${faded ? "bg-mist" : "bg-sun"}`}>
      <p className="font-semibold">{label}</p>
      <h2 className="mt-0.5 font-display text-2xl font-bold leading-snug [overflow-wrap:anywhere]">{task.title}</h2>
      {onAnswer && (
        <>
          <p className="mt-3">Say it out loud, or pick one:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {QUICK_ANSWERS.map((answer) => (
              <button key={answer} onClick={() => onAnswer(answer)} className="min-h-12 rounded-2xl rounded-bl-md bg-white px-4 py-2 text-left text-lg">
                {answer}
              </button>
            ))}
          </div>
        </>
      )}
      <button onClick={() => onStart(task.id)} className="mt-4 min-h-12 w-full rounded-full bg-ink px-5 font-bold text-white">
        Let&apos;s do 5 minutes together
      </button>
      <div className="mt-2 flex flex-wrap gap-2">
        <button onClick={() => onAction(task.id, "done")} className="min-h-12 flex-1 whitespace-nowrap rounded-full border-2 border-ink px-5 font-bold">
          Done
        </button>
        <button onClick={() => onAction(task.id, "snooze")} className="min-h-12 flex-1 whitespace-nowrap rounded-full border-2 border-ink px-5 font-bold">
          In 1 hour
        </button>
      </div>
    </section>
  );
}

function Row({ task, now, onAction, onStart }: { task: TaskView; now: number; onAction: OnAction; onStart: OnStart }) {
  const done = task.status === "done";
  const late = !done && task.due !== null && isLate(task.due, now);
  const hour = task.due?.slice(11, 13);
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
      <div className="flex min-w-0 flex-1 items-center gap-1 border-b border-line">
      <div className="min-w-0 flex-1 py-2.5">
        <p className={`text-lg leading-snug [overflow-wrap:anywhere] ${done ? "text-muted line-through" : "font-semibold"}`}>{task.title}</p>
        {!done && task.due && (
          <p className={`flex items-center gap-2 ${late ? "font-semibold text-danger" : "text-muted"}`}>
            {hour && <span aria-hidden="true" data-part={partOfDay(Number(hour))} className="day-dot shrink-0" />}
            <span>{late ? "Late: " : ""}{formatDue(task.due, now)}</span>
          </p>
        )}
      </div>
      {!done && (
        <button onClick={() => onStart(task.id)} aria-label={`${task.title}: do 5 minutes together`} className="-mr-2 grid size-12 shrink-0 place-items-center">
          <span className="grid size-9 place-items-center rounded-full bg-sun"><PlayIcon className="size-5" /></span>
        </button>
      )}
      </div>
    </li>
  );
}

export function TaskGroup({ name, tasks, now, onAction, onStart }: { name: string; tasks: TaskView[]; now: number; onAction: OnAction; onStart: OnStart }) {
  if (!tasks.length) return null;
  return (
    <section>
      <h2 className="font-display text-xl font-bold">{name}</h2>
      <ul>{tasks.map((t) => <Row key={t.id} task={t} now={now} onAction={onAction} onStart={onStart} />)}</ul>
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
