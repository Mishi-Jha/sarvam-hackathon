import { formatDue, isLate, istNow } from "@/lib/dates/format";
import { describeRepeat } from "@/lib/dates/repeat";
import { partOfDay } from "@/lib/dates/part-of-day";
import { QUICK_ANSWERS } from "@/lib/escalation/rules";
import { detectLanguage } from "@/lib/language/detect";
import { phrases, soft } from "@/lib/language/phrases";
import type { TaskAction, TaskView } from "@/lib/runs/types";
import { CheckIcon, PlayIcon } from "./icons";

const DAY_MS = 24 * 60 * 60_000;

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
  /** Demo mode: jumps ahead to the fresh start. */
  onSkipDays?: () => void;
};

export function ReminderCard({ task, faded, onAnswer, onAction, onStart, onSkipDays }: ReminderProps) {
  const label = onAnswer ? "You've been putting this off" : faded ? "Still waiting for you" : "It's time for this";
  return (
    <section className={`card p-5 transition-colors duration-700 ${faded ? "" : "bg-pink"}`}>
      <p className="text-sm font-semibold">{label}</p>
      <h2 className="mt-0.5 text-2xl font-extrabold leading-snug [overflow-wrap:anywhere]">{task.title}</h2>
      {task.after && <p className="mt-1 font-semibold [overflow-wrap:anywhere]">Your plan: right after {soft(task.after)}</p>}
      {task.reward && <p className="mt-1 font-semibold [overflow-wrap:anywhere]">Your treat after this: {task.reward}</p>}
      {onAnswer && (
        <>
          <p className="mt-3 text-muted">Say it out loud, or pick one:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {QUICK_ANSWERS.map((answer) => (
              <button key={answer} onClick={() => onAnswer(answer)} className="btn btn-small">
                {answer}
              </button>
            ))}
          </div>
        </>
      )}
      <button onClick={() => onStart(task.id)} className="btn btn-main mt-4 w-full">
        <PlayIcon className="size-5" />
        Let&apos;s do 5 minutes together
      </button>
      <div className="mt-2 flex flex-wrap gap-2">
        <button onClick={() => onAction(task.id, "done")} className="btn flex-1">
          Done
        </button>
        <button onClick={() => onAction(task.id, "snooze")} className="btn flex-1">
          In 1 hour
        </button>
      </div>
      {onSkipDays && <button onClick={onSkipDays} className="btn btn-quiet -mb-3 mt-1 w-full">Demo: skip it for 2 days</button>}
    </section>
  );
}

/** A task skipped for days. No question and no blame, only ways to begin again. */
export function FreshCard({ task, onAction, onStart }: { task: TaskView; onAction: OnAction; onStart: OnStart }) {
  return (
    <section className="card bg-mint p-5">
      <p className="text-lg font-bold leading-snug">{phrases(detectLanguage(task.title)).freshStart}</p>
      <h2 className="mt-3 text-2xl font-extrabold leading-snug [overflow-wrap:anywhere]">{task.title}</h2>
      <button onClick={() => onStart(task.id)} className="btn btn-main mt-4 w-full">
        <PlayIcon className="size-5" />
        Just 5 minutes, now
      </button>
      <button onClick={() => onAction(task.id, "restart")} className="btn mt-2 w-full">Start fresh tomorrow at 9</button>
      <div className="mt-2 flex flex-wrap gap-2">
        <button onClick={() => onAction(task.id, "done")} className="btn flex-1">Already done</button>
        <button onClick={() => onAction(task.id, "drop")} className="btn flex-1">Drop it</button>
      </div>
    </section>
  );
}

const tag = "mr-1.5 mt-1 inline-block rounded-md border-2 border-ink px-2 text-[0.8125rem] font-bold";

function Row({ task, now, onAction, onStart }: { task: TaskView; now: number; onAction: OnAction; onStart: OnStart }) {
  const done = task.status === "done";
  const late = !done && task.due !== null && isLate(task.due, now);
  const hour = task.due?.slice(11, 13);
  return (
    <li className="flex items-center gap-1 border-line pl-4 pr-2 not-first:border-t-2">
      <button
        onClick={() => onAction(task.id, done ? "undo" : "done")}
        aria-pressed={done}
        aria-label={`${task.title}: ${done ? "move back to the list" : "mark as done"}`}
        className="-ml-2.5 grid size-12 shrink-0 place-items-center"
      >
        <span className={`grid size-7 place-items-center rounded-lg border-[2.5px] border-ink ${done ? "bg-mint" : "bg-white"}`}>
          {done && <CheckIcon className="size-4" />}
        </span>
      </button>
      <div className="min-w-0 flex-1 py-3">
        <p className={`leading-snug [overflow-wrap:anywhere] ${done ? "text-muted line-through" : "font-bold"}`}>{task.title}</p>
        {!done && task.due && (
          <p className={`flex items-center gap-1.5 text-[0.9375rem] ${late ? "font-semibold text-danger" : "text-muted"}`}>
            {hour && <span aria-hidden="true" data-part={partOfDay(Number(hour))} className="day-dot shrink-0" />}
            <span>{late ? "Late: " : ""}{formatDue(task.due, now)}</span>
          </p>
        )}
        {!done && task.after && <p className="text-[0.9375rem] text-muted [overflow-wrap:anywhere]">Right after {soft(task.after)}</p>}
        {!done && task.repeat && <p className={`${tag} bg-sun`}>{describeRepeat(task.repeat)}</p>}
        {!done && task.reward && <p className={`${tag} bg-mint [overflow-wrap:anywhere]`}>Treat: {task.reward}</p>}
      </div>
      {!done && (
        <button onClick={() => onStart(task.id)} aria-label={`${task.title}: do 5 minutes together`} className="grid size-12 shrink-0 place-items-center">
          <span className="grid size-9 place-items-center rounded-lg border-2 border-ink bg-aqua"><PlayIcon className="size-4" /></span>
        </button>
      )}
    </li>
  );
}

export function TaskGroup({ name, tasks, now, onAction, onStart }: { name: string; tasks: TaskView[]; now: number; onAction: OnAction; onStart: OnStart }) {
  if (!tasks.length) return null;
  return (
    <section>
      <h2 className="mb-2 flex items-baseline gap-2 px-1 text-xl font-extrabold">
        {name} <span className="text-sm font-semibold text-muted">{tasks.length}</span>
      </h2>
      <ul className="card overflow-hidden">{tasks.map((t) => <Row key={t.id} task={t} now={now} onAction={onAction} onStart={onStart} />)}</ul>
    </section>
  );
}

/** Splits tasks the way the screens show them. Late tasks count as today's. */
export function groupTasks(tasks: TaskView[], now: number) {
  const today = istNow(now).slice(0, 10);
  const pending = tasks.filter((t) => t.status === "pending");
  const tomorrow = istNow(now + DAY_MS).slice(0, 10);
  const day = (t: TaskView) => t.due?.slice(0, 10);
  const upcoming = pending.filter((t) => t.due && day(t)! > today);
  return {
    today: pending.filter((t) => t.due && day(t)! <= today),
    upcoming,
    tomorrow: upcoming.filter((t) => day(t) === tomorrow),
    later: upcoming.filter((t) => day(t)! > tomorrow),
    undated: pending.filter((t) => !t.due),
    done: tasks.filter((t) => t.status === "done"),
  };
}
