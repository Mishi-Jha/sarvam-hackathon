import { formatDue, isLate } from "@/lib/dates/format";
import type { TaskView } from "@/lib/runs/types";

type Props = { tasks: TaskView[] | null; failed: boolean; onRetry: () => void };

export function TaskList({ tasks, failed, onRetry }: Props) {
  if (failed) {
    return (
      <div role="alert" className="flex flex-col items-start gap-2">
        <p>Tumhari list load nahi hui.</p>
        <button onClick={onRetry} className="min-h-11 font-bold underline">Phir se load karo</button>
      </div>
    );
  }
  if (!tasks) return <p className="text-muted">List aa rahi hai…</p>;
  if (!tasks.length) {
    return (
      <div>
        <h2 className="text-xl font-bold">Abhi list khaali hai</h2>
        <p className="mt-1 text-muted">
          Jo kaam taal rahe ho, neeche likh do. Hindi, Hinglish ya English, sab chalega.
        </p>
      </div>
    );
  }

  const pending = tasks.filter((t) => t.status === "pending");
  const done = tasks.filter((t) => t.status === "done");
  return (
    <section>
      <h2 className="text-xl font-bold">
        {pending.length ? `${pending.length} kaam baaki` : "Sab ho gaya!"}
      </h2>
      <ul className="mt-3 flex flex-col gap-2">
        {pending.map((task) => (
          <li key={task.id} className="rounded-xl border border-line bg-white px-4 py-3">
            <p className="font-semibold [overflow-wrap:anywhere]">{task.title}</p>
            <p className={task.due && isLate(task.due) ? "text-sm text-danger" : "text-sm text-muted"}>
              {task.due ? `${formatDue(task.due)}${isLate(task.due) ? " · reh gaya" : ""}` : "Koi date nahi"}
            </p>
          </li>
        ))}
        {done.map((task) => (
          <li key={task.id} className="px-4 py-1 text-muted [overflow-wrap:anywhere]">
            <span className="line-through">{task.title}</span> <span className="text-sm">ho gaya</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
