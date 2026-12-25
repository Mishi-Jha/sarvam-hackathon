"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { istNow } from "@/lib/dates/format";
import type { RunView, TaskAction, TaskView } from "@/lib/runs/types";
import { Dock } from "./dock";
import { CloseIcon, MuteIcon, SoundIcon } from "./icons";
import { PlanCard, type PlanDecision } from "./plan-card";
import { Sky } from "./sky";
import { ReminderCard, TaskGroups } from "./tasks";
import { useNow } from "./use-now";
import { useRecorder, useVoice } from "./use-voice";

const EXAMPLES = ["Kal subah mummy ko call karna hai", "Friday tak assignment submit karna hai", "Aaj kya karna hai?"];
const FAILED = "Kuch gadbad ho gayi. Phir se try karo.";

async function api<T>(url: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new Error("Internet check karo aur phir try karo.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error ?? FAILED);
  return data;
}
const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

function headline(tasks: TaskView[] | null, failed: boolean) {
  if (failed && !tasks) return "List load nahi hui";
  if (!tasks) return "Ek second…";
  const pending = tasks.filter((t) => t.status === "pending").length;
  if (pending) return `${pending} kaam baaki ${pending === 1 ? "hai" : "hain"}`;
  return tasks.length ? "Sab ho gaya!" : "Kya taal rahe ho?";
}

export function DoitApp() {
  const now = useNow();
  const voice = useVoice();
  const [tasks, setTasks] = useState<TaskView[] | null>(null);
  const [tasksFailed, setTasksFailed] = useState(false);
  const [run, setRun] = useState<RunView | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<"listening" | "thinking" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadTasks = useCallback(async () => {
    try {
      setTasks(await api<TaskView[]>("/api/tasks", { cache: "no-store" }));
      setTasksFailed(false);
    } catch {
      setTasksFailed(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the fetch resolves
    void loadTasks();
  }, [loadTasks]);

  const recorder = useRecorder();

  const current = istNow(now);
  const due = now ? (tasks ?? []).filter((t) => t.status === "pending" && t.remindAt && t.remindAt <= current) : [];

  // Each reminder is spoken once, and never over the user's own recording or a conversation.
  const spoken = useRef(new Set<string>());
  const quiet = !recorder.recording && !busy && !run;
  useEffect(() => {
    const next = quiet ? due.find((t) => !spoken.current.has(`${t.id} ${t.remindAt}`)) : undefined;
    if (!next) return;
    due.forEach((t) => spoken.current.add(`${t.id} ${t.remindAt}`));
    voice.play(`/api/tasks/${next.id}/speech`);
  });

  async function send(url: string, body: unknown, aloud: boolean): Promise<boolean> {
    setBusy("thinking");
    setError(null);
    try {
      const next = await api<RunView>(url, json("POST", body));
      setRun(next);
      if (aloud) voice.play(`/api/runs/${next.id}/speech`);
      if (next.status === "done") await loadTasks();
      return true;
    } catch (e) {
      setError((e as Error).message);
      setRun(null);
      return false;
    } finally {
      setBusy(null);
    }
  }

  /** aloud: answer in voice when the user spoke. */
  async function say(message: string, aloud = false) {
    const input = message.trim();
    if (!input || busy) return;
    voice.stop();
    setSaid(input);
    setText("");
    const ok = await (run?.status === "needs_answer"
      ? send(`/api/runs/${run.id}/resume`, { type: "answer", text: input }, aloud)
      : send("/api/runs", { input }, aloud));
    if (!ok) setText(input);
  }

  async function hear(audio: Blob) {
    setBusy("listening");
    setError(null);
    const form = new FormData();
    form.append("audio", audio);
    try {
      const heard = await api<{ text: string }>("/api/transcribe", { method: "POST", body: form });
      setBusy(null);
      await say(heard.text, true);
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  }

  function record() {
    voice.unlock();
    voice.stop();
    setError(null);
    void recorder.start((audio) => void hear(audio), setError);
  }

  async function act(id: string, action: TaskAction) {
    voice.stop();
    try {
      await api(`/api/tasks/${id}`, json("PATCH", { action }));
      await loadTasks();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function close() {
    voice.stop();
    setRun(null);
    setSaid(null);
    setError(null);
  }

  const deciding = run?.status === "needs_approval";
  const sheet = said !== null || busy !== null || error !== null;

  return (
    <div className="relative mx-auto flex h-dvh w-full max-w-md flex-col overflow-hidden bg-white">
      <div className="flex-1 overflow-y-auto overscroll-contain">
        <Sky
          now={now}
          title={headline(tasks, tasksFailed)}
          action={
            <button onClick={voice.toggle} aria-pressed={voice.enabled} aria-label="Awaaz mein jawab" className="-mr-3 grid size-12 place-items-center">
              {voice.enabled ? <SoundIcon /> : <MuteIcon />}
            </button>
          }
        />
        <main className="relative -mt-7 flex flex-col gap-6 rounded-t-[1.75rem] bg-white px-6 pb-8 pt-6">
          {tasksFailed && (
            <button onClick={() => void loadTasks()} className="min-h-12 self-start font-bold underline underline-offset-4">
              Phir se load karo
            </button>
          )}
          {due.map((t) => <ReminderCard key={t.id} task={t} onAction={(id, a) => void act(id, a)} />)}
          {tasks && tasks.length > 0 && (
            <TaskGroups tasks={tasks.filter((t) => !due.includes(t))} onAction={(id, a) => void act(id, a)} />
          )}
          {tasks?.length === 0 && (
            <section>
              <p className="text-lg">Mic dabao aur bol do. Hindi, Hinglish, English, sab chalega. Jaise:</p>
              <ul className="mt-3 flex flex-col items-start gap-2">
                {EXAMPLES.map((example) => (
                  <li key={example}>
                    <button onClick={() => void say(example)} disabled={busy !== null || deciding} className="min-h-12 rounded-2xl rounded-bl-md bg-mist px-4 py-2 text-left text-lg">
                      {example}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </main>
      </div>

      {sheet && (
        <section aria-live="polite" className="sheet relative max-h-[72dvh] shrink-0 overflow-y-auto rounded-t-[1.75rem] bg-white px-6 pb-3 pt-5">
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0 py-1 text-muted [overflow-wrap:anywhere]">{said ? `“${said}”` : ""}</p>
            {!busy && !deciding && (
              <button onClick={close} aria-label="Band karo" className="-mr-3 -mt-2 grid size-12 shrink-0 place-items-center">
                <CloseIcon />
              </button>
            )}
          </div>
          {busy && <p className="thinking pb-3 font-display text-2xl font-bold">{busy === "listening" ? "Sun liya, likh rahi hoon" : "Soch rahi hoon"}</p>}
          {error && <p role="alert" className="pb-3 text-lg font-semibold text-danger">{error}</p>}
          {!busy && run?.status === "done" && <p className="whitespace-pre-line pb-3 text-xl font-semibold [overflow-wrap:anywhere]">{run.reply}</p>}
          {!busy && run?.status === "needs_answer" && (
            <div className="pb-3">
              <p className="whitespace-pre-line font-display text-2xl font-bold leading-snug [overflow-wrap:anywhere]">{run.question.text}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {run.question.options.map((option) => (
                  <button key={option} onClick={() => void say(option)} className="min-h-12 rounded-full border-2 border-ink px-5 text-left font-bold">
                    {option}
                  </button>
                ))}
              </div>
            </div>
          )}
          {deciding && (
            <PlanCard key={run.id} plan={run.plan} now={now} busy={busy !== null} onDecide={(decision: PlanDecision) => void send(`/api/runs/${run.id}/resume`, { type: "approval", ...decision }, false)} />
          )}
        </section>
      )}

      {!deciding && (
        <Dock
          text={text}
          placeholder={run?.status === "needs_answer" ? "Jawab do" : "Bolo ya likho"}
          busy={busy !== null}
          analyser={recorder.analyser}
          onText={setText}
          onSubmit={() => void say(text)}
          onRecord={record}
          onSendRecording={recorder.send}
          onCancelRecording={recorder.cancel}
        />
      )}
    </div>
  );
}
