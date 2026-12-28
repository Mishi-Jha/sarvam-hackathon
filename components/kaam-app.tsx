"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { levelOf, type Level } from "@/lib/escalation/level";
import { treatLine } from "@/lib/habits/habits";
import { detectLanguage } from "@/lib/language/detect";
import { phrases } from "@/lib/language/phrases";
import type { RecapView } from "@/lib/recap/recap";
import type { DemoAction, FocusAction, FocusView, MessageAction, MessageView, PaymentAction, PaymentView, RunView, TaskAction, TaskList, TaskView } from "@/lib/runs/types";
import { api, json } from "./api";
import { ContactForm } from "./contacts";
import { DemoBar } from "./demo-bar";
import { Dock } from "./dock";
import { FocusScreen } from "./focus-screen";
import { CameraIcon, CloseIcon, PlayIcon } from "./icons";
import { NavBar, type Tab } from "./nav-bar";
import { Petals } from "./petals";
import { MessageCard } from "./message-card";
import { PaymentCard } from "./payment-card";
import { shrinkPhoto } from "./photo";
import { PlanCard, type PlanDecision } from "./plan-card";
import { PushNudge } from "./push-nudge";
import { RecapNudge } from "./recap-nudge";
import { Settings } from "./settings";
import { Face, type Mood } from "./face";
import { Sky, skyPart } from "./sky";
import { FreshCard, groupTasks, ReminderCard, TaskGroup } from "./tasks";
import { tourStep } from "@/lib/tour/step";
import { TourBar } from "./tour-bar";
import { setDemoClock, useNow } from "./use-now";
import { usePush } from "./use-push";
import { useRecorder, useVoice } from "./use-voice";
import { WeekPage } from "./week-page";

// One of each language, because the user can speak any of them.
const EXAMPLES = ["Call the bank tomorrow morning", "Friday tak assignment submit karna hai", "परसों शाम को doctor के पास जाना है"];
const EXAMPLE_COLOURS = ["bg-peach", "bg-lilac", "bg-aqua"];
const COMING_UP = 3;
const CELEBRATE_MS = 2600;
const PHOTO_KEY = "kaamai-photo-ok";
const BUSY = { listening: "Writing that down…", thinking: "Thinking…", saving: "Saving…", closing: "One second…", reading: "Reading your page…", tour: "One second…" };

/** App times are IST text such as 2026-12-26T09:00. */
const ignoredLevel = (task: TaskView, now: number): Level =>
  now && task.status === "pending" && task.remindAt ? levelOf(new Date(`${task.remindAt}+05:30`), new Date(now), task.due) : "none";

function headline(tasks: TaskView[] | null, failed: boolean, today: number) {
  if (failed && !tasks) return "Can't load your list";
  if (!tasks) return "One second…";
  if (today) return `${today} left for today`;
  if (!tasks.length) return "Putting it off?";
  return tasks.some((t) => t.status === "pending") ? "Nothing due today" : "All done!";
}

export function KaamApp() {
  const now = useNow();
  const voice = useVoice();
  const [tab, setTab] = useState<Tab>("today");
  const [tasks, setTasks] = useState<TaskView[] | null>(null);
  const [payments, setPayments] = useState<PaymentView[]>([]);
  const [messages, setMessages] = useState<MessageView[]>([]);
  const [focus, setFocus] = useState<FocusView | null>(null);
  const [recap, setRecap] = useState<RecapView | null>(null);
  const [recapFailed, setRecapFailed] = useState(false);
  const [demo, setDemo] = useState(false);
  const [tourTaskId, setTourTaskId] = useState<string | null>(null);
  const [tasksFailed, setTasksFailed] = useState(false);
  const [run, setRun] = useState<RunView | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<keyof typeof BUSY | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Lists can arrive out of order. Only the newest request may change the screen.
  const latest = useRef(0);
  const picker = useRef<HTMLInputElement>(null);
  /** A small copy of the photo being read, as an object URL. */
  const [photo, setPhoto] = useState<string | null>(null);
  useEffect(() => () => void (photo && URL.revokeObjectURL(photo)), [photo]);
  // Asked once, before the first photo leaves the phone.
  const [askingPhoto, setAskingPhoto] = useState(false);

  const loadTasks = useCallback(async () => {
    const mine = ++latest.current;
    try {
      const list = await api<TaskList>("/api/tasks", { cache: "no-store" });
      if (mine !== latest.current) return;
      setTasks(list.tasks);
      setPayments(list.payments);
      setMessages(list.messages);
      setFocus(list.focus);
      setDemo(list.demoMinutes !== null);
      setTourTaskId(list.tourTaskId);
      setDemoClock(list.demoMinutes ?? 0);
      setTasksFailed(false);
    } catch {
      if (mine === latest.current) setTasksFailed(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the fetch resolves
    void loadTasks();
  }, [loadTasks]);

  // Tasks may have changed from a notification or another tab.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") void loadTasks();
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [loadTasks]);
  const refreshTasks = useCallback(() => void loadTasks(), [loadTasks]);
  const push = usePush(refreshTasks);

  const recorder = useRecorder();

  // Counts finished tasks, so each one restarts the petals.
  const [finished, setFinished] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  useEffect(() => {
    if (!finished) return;
    const timer = setTimeout(() => setCelebrating(false), CELEBRATE_MS);
    return () => clearTimeout(timer);
  }, [finished]);
  function celebrate() {
    setFinished((n) => n + 1);
    setCelebrating(true);
  }

  const due = (tasks ?? []).filter((t) => ignoredLevel(t, now) !== "none");
  // Skipped for days. The tour is about the first hour, so its sample never gets here.
  const fresh = due.filter((t) => t.id !== tourTaskId && ignoredLevel(t, now) === "fresh");
  // One question at a time, starting with the task that has waited longest. Never next to a fresh start, which drops the guilt.
  const stuck = fresh.length ? undefined : due
    .filter((t) => ["grey", "fresh"].includes(ignoredLevel(t, now)))
    .sort((a, b) => a.remindAt!.localeCompare(b.remindAt!))[0];

  // Only Today shows the question, so on other tabs the user can still add a task.
  const asking = tab === "today" ? stuck : undefined;

  // Each reminder is spoken once, then once more as a question when the app goes grey. Never twice, and
  // never over the user's own recording or a conversation.
  const spoken = useRef(new Set<string>());
  const quiet = !recorder.recording && !busy && !run && !focus && tab !== "week";
  useEffect(() => {
    const key = (t: TaskView) => `${t.id} ${t.remindAt} ${t === stuck ? "stuck" : fresh.includes(t) ? "fresh" : ""}`;
    const isNew = (t: TaskView) => !spoken.current.has(key(t));
    const next = !quiet ? undefined : stuck && isNew(stuck) ? stuck : due.find(isNew);
    if (!next) return;
    due.forEach((t) => spoken.current.add(key(t)));
    voice.play(`/api/tasks/${next.id}/speech`);
  });

  async function send(url: string, body: unknown, aloud: boolean, waiting: keyof typeof BUSY = "thinking"): Promise<boolean> {
    setBusy(waiting);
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
    setPhoto(null);
    setAskingPhoto(false);
    setSaid(input);
    setText("");
    const ok = await (run?.status === "needs_answer"
      ? send(`/api/runs/${run.id}/resume`, { type: "answer", text: input }, aloud)
      : send(asking ? `/api/tasks/${asking.id}/blocker` : "/api/runs", { input }, aloud));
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

  function choosePhoto() {
    if (localStorage.getItem(PHOTO_KEY)) return picker.current?.click();
    close();
    setAskingPhoto(true);
  }

  async function look(file: File) {
    localStorage.setItem(PHOTO_KEY, "yes");
    close();
    setBusy("reading");
    try {
      const small = await shrinkPhoto(file);
      setPhoto(URL.createObjectURL(small));
      const form = new FormData();
      form.append("photo", small, "photo.jpg");
      setRun(await api<RunView>("/api/photos", { method: "POST", body: form }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  function record() {
    voice.unlock();
    voice.stop();
    setError(null);
    setAskingPhoto(false);
    void recorder.start((audio) => void hear(audio), setError);
  }

  /** Five minutes on a task skipped for days. It stops being late first, so tomorrow is a normal day. */
  async function startFresh(id: string) {
    voice.unlock();
    try {
      await api(`/api/tasks/${id}`, json("PATCH", { action: "restart" }));
      await startTogether(id);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  /** Reminds the user to take the treat they picked, once the task is done. */
  function offerTreat(id: string) {
    const task = tasks?.find((t) => t.id === id);
    if (!task?.reward) return;
    setSaid(null);
    setRun({ id, status: "done", reply: treatLine({ title: task.title, reward: task.reward }) });
    voice.play(`/api/tasks/${id}/speech?part=treat`);
  }

  async function act(id: string, action: TaskAction) {
    voice.stop();
    try {
      await api(`/api/tasks/${id}`, json("PATCH", { action }));
      if (action === "done") {
        // What she said about it no longer fits, such as "your message is ready".
        if (run?.status === "done") close();
        celebrate();
        // At once, so a finished task and its draft don't linger while the list loads.
        setTasks((all) => all?.map((t) => (t.id === id ? { ...t, status: "done" } : t)) ?? null);
        setMessages((all) => all.filter((m) => m.taskId !== id));
      }
      await loadTasks();
      if (action === "done") offerTreat(id);
      const say = phrases(detectLanguage(tasks?.find((t) => t.id === id)?.title ?? ""));
      if (action === "restart" || action === "drop") {
        setSaid(null);
        setRun({ id, status: "done", reply: action === "restart" ? say.restarted : say.letGo });
      }
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function settle(payment: PaymentView, action: PaymentAction) {
    voice.stop();
    setError(null);
    try {
      // keepalive: opening the UPI app may put this page to sleep before the request is sent.
      await api(`/api/payments/${payment.id}`, { ...json("PATCH", { action }), keepalive: true });
      await loadTasks();
      if (action === "opened") return;
      if (action === "paid") celebrate();
      const reply = {
        paid: phrases(payment.language).paid(payment.name),
        not_paid: phrases(payment.language).notPaid,
        cancelled: phrases(payment.language).payCancelled,
      }[action];
      setSaid(null);
      setRun({ id: payment.id, status: "done", reply });
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function tell(message: MessageView, action: MessageAction) {
    voice.stop();
    setError(null);
    try {
      await api(`/api/messages/${message.id}`, { ...json("PATCH", { action }), keepalive: true });
      if (action === "sent" || action === "finished") celebrate();
      await loadTasks();
      const reply = {
        opened: null,
        not_sent: null,
        sent: phrases(message.language).sent,
        finished: phrases(message.language).sentAndDone,
        cancelled: phrases(message.language).thrownAway,
      }[action];
      if (!reply) return;
      setSaid(null);
      setRun({ id: message.id, status: "done", reply });
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function startTogether(taskId: string) {
    voice.unlock();
    close();
    setBusy("thinking");
    try {
      setFocus((await api<{ focus: FocusView }>("/api/focus", json("POST", { taskId }))).focus);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const loadRecap = useCallback(async () => {
    try {
      setRecap(await api<RecapView>("/api/recap", { cache: "no-store" }));
      setRecapFailed(false);
    } catch {
      setRecapFailed(true);
    }
  }, []);
  // A new list means something may have been finished, or the demo clock moved.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the fetch resolves
    if (tab === "week") void loadRecap();
  }, [tab, tasks, loadRecap]);

  function hearRecap() {
    voice.unlock();
    voice.play("/api/recap/speech");
  }

  async function endTogether(current: FocusView, action: FocusAction) {
    voice.stop();
    setError(null);
    try {
      const next = await api<{ focus: FocusView | null }>(`/api/focus/${current.id}`, json("PATCH", { action }));
      if (action === "done") celebrate();
      setFocus(next.focus);
      if (next.focus) return;
      await loadTasks();
      if (action === "done") offerTreat(current.taskId);
      if (action === "stop") setRun({ id: current.id, status: "done", reply: "You made a start, and that's what counts. I'll remind you tomorrow at 9." });
    } catch (e) {
      setError((e as Error).message);
    }
  }

  // Demo changes are sent one after another, so quick taps can't arrive in the wrong order.
  const demoQueue = useRef<Promise<unknown>>(Promise.resolve());
  function changeDemo(action: DemoAction) {
    voice.unlock();
    setError(null);
    // The switch moves at once. A list requested before this tap must not move it back.
    latest.current++;
    const switching = action === "on" || action === "off";
    if (switching) setDemo(action === "on");
    const sent = demoQueue.current.then(async () => {
      try {
        await api("/api/demo", json("PATCH", { action }));
      } catch (e) {
        setError((e as Error).message);
        if (switching && demoQueue.current === sent) setDemo(action === "off");
      }
      // Also after a failure, to show what the server really has. A later tap loads its own list.
      if (demoQueue.current === sent) await loadTasks();
    });
    demoQueue.current = sent;
    return sent;
  }

  async function changeTour(action: "start" | "end") {
    voice.unlock();
    close();
    setBusy("tour");
    try {
      await api("/api/tour", json("POST", { action }));
      // The same sample may be spoken again on a second tour.
      spoken.current.clear();
      await loadTasks();
      setTab("today");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  function openTab(next: Tab) {
    // My Week has no conversation, so an open one would cover it.
    if (next === "week") close();
    else if (tab === "week") voice.stop();
    setTab(next);
    // The list may have changed in another window or from a notification.
    if (next !== "settings") void loadTasks();
  }

  function close() {
    voice.stop();
    setRun(null);
    setSaid(null);
    setPhoto(null);
    setAskingPhoto(false);
    setError(null);
  }

  const deciding = run?.status === "needs_approval";
  const sheet = said !== null || run !== null || busy !== null || error !== null || askingPhoto;
  const groups = groupTasks(tasks ?? [], now);
  const waiting = (list: TaskView[]) => list.filter((t) => !due.includes(t));
  const upcoming = waiting(groups.upcoming);
  const mood: Mood = recorder.recording ? "listening"
    : busy ? "thinking"
    : celebrating ? "happy"
    : stuck ? "worried"
    : tasks && !groups.today.length && !sheet ? "sleepy"
    : "calm";
  const sky = { now, mood, speaking: voice.speaking };
  const title = celebrating ? "Nice one!" : headline(tasks, tasksFailed, groups.today.length);
  const onAction = (id: string, action: TaskAction) => void act(id, action);
  const onStart = (id: string) => void startTogether(id);
  // The open conversation takes over from the card's own question.
  const talking = busy !== null || run?.status === "needs_answer" || deciding;
  const sample = tourTaskId ? tasks?.find((t) => t.id === tourTaskId) : undefined;
  const step = tourStep(sample, sample ? ignoredLevel(sample, now) : "none");
  // The heading and Ishita's face change when the app goes grey, and at each step of the tour. Bring them into view.
  const scroller = useRef<HTMLDivElement>(null);
  const heading = stuck ? `stuck ${stuck.id}` : fresh.length ? `fresh ${fresh[0].id}` : "";
  useEffect(() => {
    if (tourTaskId || heading) scroller.current?.scrollTo({ top: 0 });
  }, [tourTaskId, step, heading]);
  // Until the clock has moved, a second tap would jump over a step.
  const [moving, setMoving] = useState(false);
  async function nextTourStep() {
    setMoving(true);
    await tourMove();
    setMoving(false);
  }
  function tourMove() {
    if (step === "over") return changeTour("end");
    if (tab !== "today") setTab("today");
    if (step === "planned") return changeDemo("next");
    if (step === "due") {
      void changeDemo("skip");
      return changeDemo("skip");
    }
    return say("darr lag raha hai, sir gussa ho jayenge", true);
  }
  const inOrder = [...due].sort((a, b) => Number(b === stuck || fresh.includes(b)) - Number(a === stuck || fresh.includes(a)));
  const reminders = inOrder.map((t) => fresh.includes(t) ? <FreshCard key={t.id} task={t} onAction={onAction} onStart={(id) => void startFresh(id)} /> : (
    <ReminderCard
      key={t.id}
      task={t}
      faded={ignoredLevel(t, now) !== "due"}
      onAnswer={t === stuck && !talking ? (answer) => void say(answer) : undefined}
      onAction={onAction}
      onStart={onStart}
      onSkipDays={demo && !tourTaskId && t === stuck && !talking ? () => void changeDemo("days") : undefined}
    />
  ));
  const paymentCard = (p: PaymentView) => <PaymentCard key={p.id} payment={p} onAction={(action) => void settle(p, action)} />;
  // Just approved, so it is shown in the open conversation and not twice.
  const isFresh = (item: { runId: string }) => run?.status === "done" && !busy && item.runId === run.id;
  const messageCard = (m: MessageView) => <MessageCard key={m.id} message={m} onAction={(action) => void tell(m, action)} />;
  const justMade = [...payments.filter(isFresh).map(paymentCard), ...messages.filter(isFresh).map(messageCard)];
  const unsettled = [
    ...payments.filter((p) => !isFresh(p)).map(paymentCard),
    ...messages.filter((m) => !isFresh(m)).map(messageCard),
  ];
  const freshOpened = [...payments, ...messages].some((item) => isFresh(item) && item.status === "opened");
  const retry = tasksFailed && (
    <section role="alert" className="card bg-peach p-5">
      <h2 className="text-lg font-bold">Your list didn&apos;t load</h2>
      <p>Your tasks are safe. Check your internet and try again.</p>
      <button onClick={() => void loadTasks()} className="btn mt-3 w-full">
        Load again
      </button>
    </section>
  );
  const tourOffer = !tourTaskId && tasks !== null && !tasks.some((t) => t.status === "pending") && (
    <section className="card bg-lilac p-5">
      <h2 className="text-xl font-extrabold">New here?</h2>
      <p>Watch what happens when you ignore a task. It takes a minute and leaves nothing on your list.</p>
      <button onClick={() => void changeTour("start")} disabled={busy !== null || deciding} className="btn btn-main mt-3 min-h-13 w-full">
        <PlayIcon className="size-5" />
        See how it works
      </button>
    </section>
  );
  const empty = tasks?.length === 0 && (
    <section className="card p-5">
      <h2 className="text-lg font-bold">Just say it</h2>
      <p className="text-muted">In Hindi, Hinglish or English. Tap the mic, or try one of these:</p>
      <ul className="mt-3 flex flex-col items-start gap-2">
        {EXAMPLES.map((example, i) => (
          <li key={example}>
            <button onClick={() => void say(example)} disabled={busy !== null || deciding} className={`bubble press min-h-12 rounded-bl-none text-left ${EXAMPLE_COLOURS[i]}`}>
              {example}
            </button>
          </li>
        ))}
      </ul>
      <button onClick={choosePhoto} disabled={busy !== null || deciding} className="btn mt-4 w-full">
        <CameraIcon className="size-5" />
        Or snap a notice or bill
      </button>
    </section>
  );

  const page = "relative flex flex-col border-t-[3px] border-ink bg-canvas px-4 pb-8 pt-5";

  if (focus) {
    return (
      <div className="frame relative mx-auto flex h-dvh w-full max-w-md flex-col overflow-hidden bg-canvas">
        <FocusScreen key={focus.id} focus={focus} reward={tasks?.find((t) => t.id === focus.taskId)?.reward ?? null} now={now} demo={demo} speaking={voice.speaking} error={error} onSpeak={voice.play} onAnswer={(action) => void endTogether(focus, action)} />
      </div>
    );
  }

  return (
    <div data-grey={stuck !== undefined} className="frame relative mx-auto flex h-dvh w-full max-w-md flex-col overflow-hidden bg-canvas">
      {celebrating && <Petals key={finished} />}
      {tourTaskId ? (
        <TourBar
          step={step}
          answering={busy === "thinking" || busy === "saving" ? busy : deciding ? (run.example ? "example" : "plan") : step === "over" && justMade.length ? "message" : null}
          voiceLimited={voice.limited}
          busy={busy !== null || moving}
          onNext={() => void nextTourStep()}
          onEnd={() => void changeTour("end")}
        />
      ) : (
        demo && <DemoBar now={now} onChange={(a) => void changeDemo(a)} />
      )}
      <div key={tab} ref={scroller} className="flex-1 overflow-y-auto overscroll-contain">
        {tab === "today" && (
          <>
            <Sky
              {...sky}
              title={stuck ? "What's stopping you?" : fresh.length ? "A fresh start?" : title}
              progress={stuck ? undefined : { done: groups.done.length, total: groups.done.length + groups.today.length }}
            />
            <main className={`${page} gap-6`}>
              {retry}
              {reminders}
              {unsettled}
              {!stuck && !tourTaskId && now > 0 && tasks !== null && tasks.length > 0 && <RecapNudge now={now} onOpen={() => { openTab("week"); hearRecap(); }} />}
              {!stuck && !tourTaskId && tasks?.some((t) => t.status === "pending" && t.remindAt) && <PushNudge push={push} />}
              <TaskGroup name="To do today" tasks={waiting(groups.today)} now={now} onAction={onAction} onStart={onStart} />
              <TaskGroup name="Coming up" tasks={upcoming.slice(0, COMING_UP)} now={now} onAction={onAction} onStart={onStart} />
              {upcoming.length + groups.undated.length > Math.min(upcoming.length, COMING_UP) && (
                <button onClick={() => openTab("tasks")} className="btn w-full">
                  See all tasks
                </button>
              )}
              {tourOffer}
              {empty}
            </main>
          </>
        )}
        {tab === "tasks" && (
          <>
            <Sky {...sky} title="All tasks" />
            <main className={`${page} gap-7`}>
              {retry}
              {/* Every task stays in this list, also one whose reminder is showing on Today. */}
              {due.length + unsettled.length > 0 && (
                <button onClick={() => openTab("today")} className="btn w-full bg-pink">
                  {due.length + unsettled.length} waiting for you on Today
                </button>
              )}
              <TaskGroup name="Today" tasks={groups.today} now={now} onAction={onAction} onStart={onStart} />
              <TaskGroup name="Tomorrow" tasks={groups.tomorrow} now={now} onAction={onAction} onStart={onStart} />
              <TaskGroup name="Later" tasks={groups.later} now={now} onAction={onAction} onStart={onStart} />
              <TaskGroup name="No date" tasks={groups.undated} now={now} onAction={onAction} onStart={onStart} />
              <TaskGroup name="Done in the last day" tasks={groups.done} now={now} onAction={onAction} onStart={onStart} />
              {empty}
            </main>
          </>
        )}
        {tab === "week" && (
          <>
            <Sky {...sky} title={recap?.headline ?? "My Week"} />
            <main className={`${page} gap-5`}>
              <WeekPage recap={recap} failed={recapFailed} canSpeak={voice.enabled} speaking={voice.speaking} onSpeak={hearRecap} onRetry={() => void loadRecap()} />
            </main>
          </>
        )}
        {tab === "settings" && (
          <>
            <Sky {...sky} title="Settings" />
            <main className={page}>
              <Settings voice={voice} push={push} demo={demo} onDemo={() => (tourTaskId ? void changeTour("end") : void changeDemo(demo ? "off" : "on"))} />
            </main>
          </>
        )}
      </div>

      {sheet && (
        <section aria-live="polite" className="sheet relative z-10 max-h-[76%] shrink-0 overflow-y-auto border-t-[3px] border-ink bg-white px-5 pb-3 pt-4">
          <div className="mb-3 flex items-start justify-end gap-1">
            {said && <p className="bubble min-w-0 rounded-br-none bg-lilac">{said}</p>}
            {/* eslint-disable-next-line @next/next/no-img-element -- a local file, so there is nothing to optimise */}
            {photo && <img src={photo} alt="Your photo" className={`${deciding ? "h-16" : "h-28"} max-w-40 rounded-xl border-[2.5px] border-ink object-cover object-top`} />}
            {!busy && !deciding && (
              <button onClick={close} aria-label="Close" className="-mr-2 grid size-11 shrink-0 place-items-center text-muted">
                <CloseIcon />
              </button>
            )}
          </div>
          <div data-part={skyPart(now)} className="orb-colours flex items-start gap-3">
            <div className="-ml-1 size-12 shrink-0"><Face mood={mood === "sleepy" ? "calm" : mood} speaking={voice.speaking} moon={skyPart(now) === "night"} /></div>
            <div className="min-w-0 flex-1 pt-3">
          {deciding && (
            <div className="pb-3">
              {run.message && <p className="[overflow-wrap:anywhere]">{run.message}</p>}
              <h2 className="text-lg font-bold">{run.ask}</h2>
            </div>
          )}
          {busy && <p className="thinking pb-3 text-lg font-semibold">{BUSY[busy]}</p>}
          {askingPhoto && (
            <div className="pb-3">
              <h2 className="text-lg font-bold leading-snug">Snap a notice, assignment or bill. I&apos;ll find what you need to do.</h2>
              <p className="mt-1 text-[0.9375rem] text-muted">Sarvam reads the photo and may keep it for up to 45 days. KaamAI doesn&apos;t store it. Cover anything private first.</p>
              <button onClick={() => picker.current?.click()} className="btn btn-main mt-3 w-full">
                <CameraIcon className="size-5" />
                Choose a photo
              </button>
            </div>
          )}
          {error && <p role="alert" className="pb-3 font-semibold text-danger">{error}</p>}
          {!busy && run?.status === "done" && !freshOpened && <p className="whitespace-pre-line pb-3 text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{run.reply}</p>}
          {!busy && run?.status === "done" && run.startTaskId && (
            <button onClick={() => void startTogether(run.startTaskId!)} className="btn btn-main mb-3 w-full">
              <PlayIcon className="size-5" />
              Start now, together
            </button>
          )}
          {justMade.length > 0 && <div className="flex flex-col gap-3 pb-3">{justMade}</div>}
          {!busy && run?.status === "needs_answer" && (
            <div className="pb-3">
              <p className="whitespace-pre-line text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{run.question.text}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {run.question.options.map((option) => (
                  <button key={option} onClick={() => void say(option)} className="btn whitespace-normal text-left">
                    {option}
                  </button>
                ))}
              </div>
              {run.question.addContact && (
                <div className="mt-3">
                  <ContactForm key={run.id} name={run.question.addContact} onSaved={(c) => void say(`I saved ${c.name}. Please go ahead.`)} />
                </div>
              )}
            </div>
          )}
            </div>
          </div>
          {deciding && (
            <PlanCard key={run.id} plan={run.plan} now={now} busy={busy !== null} onDecide={(decision: PlanDecision) => void send(`/api/runs/${run.id}/resume`, { type: "approval", ...decision }, false, decision.approved ? "saving" : "closing")} />
          )}
        </section>
      )}

      <input
        ref={picker}
        type="file"
        accept="image/*"
        aria-label="Photo of a page"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          // Cleared so the same photo can be chosen again.
          e.target.value = "";
          if (file) void look(file);
        }}
      />
      {/* A plan needs a decision first, so the ways to do something else step aside. */}
      {!deciding && (
        <div className={`relative z-10 flex flex-col gap-1.5 bg-white px-4 pb-[max(0.375rem,env(safe-area-inset-bottom))] pt-2.5 ${sheet ? "" : "border-t-[3px] border-ink"}`}>
          {(tab === "today" || tab === "tasks") && (
            <Dock
              text={text}
              placeholder={run?.status === "needs_answer" ? "Your answer" : asking ? "Tell me why" : "Speak or type a task"}
              busy={busy !== null}
              analyser={recorder.analyser}
              onText={setText}
              onSubmit={() => void say(text)}
              onRecord={record}
              onPhoto={run?.status === "needs_answer" ? undefined : choosePhoto}
              onSendRecording={recorder.send}
              onCancelRecording={recorder.cancel}
            />
          )}
          {!recorder.recording && <NavBar tab={tab} onTab={openTab} />}
        </div>
      )}
    </div>
  );
}
