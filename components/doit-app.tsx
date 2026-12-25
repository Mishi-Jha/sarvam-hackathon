"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { RunView, TaskView } from "@/lib/runs/types";
import { PlanCard, type PlanDecision } from "./plan-card";
import { TaskList } from "./task-list";

async function post(url: string, body: unknown): Promise<RunView> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Internet check karo aur phir try karo.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error ?? "Kuch gadbad ho gayi. Phir se try karo.");
  return data;
}

export function DoitApp() {
  const [tasks, setTasks] = useState<TaskView[] | null>(null);
  const [tasksFailed, setTasksFailed] = useState(false);
  const [run, setRun] = useState<RunView | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const conversation = useRef<HTMLElement>(null);

  const loadTasks = useCallback(async () => {
    try {
      const response = await fetch("/api/tasks", { cache: "no-store" });
      if (!response.ok) throw new Error();
      setTasks(await response.json());
      setTasksFailed(false);
    } catch {
      setTasksFailed(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the fetch resolves
    void loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    if (said) conversation.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [said, run, busy, error]);

  async function send(url: string, body: unknown): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      const next = await post(url, body);
      setRun(next);
      if (next.status === "done") await loadTasks();
      return true;
    } catch (e) {
      setError((e as Error).message);
      setRun(null);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function say(message: string) {
    const input = message.trim();
    if (!input || busy) return;
    setSaid(input);
    setText("");
    const ok = await (run?.status === "needs_answer"
      ? send(`/api/runs/${run.id}/resume`, { type: "answer", text: input })
      : send("/api/runs", { input }));
    if (!ok) setText(input);
  }

  function decide(decision: PlanDecision) {
    if (run && !busy) void send(`/api/runs/${run.id}/resume`, { type: "approval", ...decision });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void say(text);
  }

  const deciding = run?.status === "needs_approval";

  return (
    <div className="mx-auto flex h-dvh w-full max-w-md flex-col bg-paper">
      <header className="bg-marigold px-5 pb-5 pt-6">
        <h1 className="text-3xl font-extrabold leading-none tracking-tight">DOIT</h1>
        <p className="mt-1 text-base">Bolo kya karna hai.</p>
      </header>

      <main className="flex-1 overflow-y-auto px-5 py-5">
        <TaskList tasks={tasks} failed={tasksFailed} onRetry={() => void loadTasks()} />

        {said && (
          <section ref={conversation} aria-live="polite" className="mt-8 flex flex-col gap-3">
            <p className="max-w-[85%] self-end rounded-2xl rounded-br-sm bg-aubergine px-4 py-2 text-white [overflow-wrap:anywhere]">
              {said}
            </p>
            {busy && <p className="text-muted">Soch raha hoon…</p>}
            {error && (
              <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-danger">
                {error}
              </p>
            )}
            {!busy && run?.status === "done" && (
              <p className="whitespace-pre-line [overflow-wrap:anywhere]">{run.reply}</p>
            )}
            {!busy && run?.status === "needs_answer" && (
              <div className="flex flex-col gap-3">
                <p className="whitespace-pre-line [overflow-wrap:anywhere]">{run.question.text}</p>
                <div className="flex flex-wrap gap-2">
                  {run.question.options.map((option) => (
                    <button
                      key={option}
                      onClick={() => void say(option)}
                      className="min-h-11 rounded-full border-2 border-aubergine px-4 text-left font-semibold"
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {deciding && <PlanCard key={run.id} plan={run.plan} busy={busy} onDecide={decide} />}
          </section>
        )}
      </main>

      <form onSubmit={submit} className="flex gap-2 border-t border-line bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
          disabled={deciding}
          aria-label="Kya karna hai?"
          placeholder={
            deciding ? "Pehle plan dekh lo" : run?.status === "needs_answer" ? "Jawab likho" : "Kal bijli ka bill bharna hai"
          }
          className="min-h-12 min-w-0 flex-1 rounded-xl border border-line bg-paper px-4 disabled:opacity-60"
        />
        <button
          disabled={busy || deciding || !text.trim()}
          className="min-h-12 rounded-xl bg-aubergine px-5 font-bold text-white disabled:opacity-40"
        >
          Bhejo
        </button>
      </form>
    </div>
  );
}
