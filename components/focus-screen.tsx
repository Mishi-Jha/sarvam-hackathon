"use client";

import { useEffect, useRef, useState } from "react";
import { FOCUS_LINES, FOCUS_MS, focusPart, timeLeft } from "@/lib/focus/session";
import type { FocusAction, FocusView } from "@/lib/runs/types";
import { Face } from "./face";
import { skyPart } from "./sky";

const RING = 2 * Math.PI * 56;

type Props = {
  focus: FocusView;
  /** What the user gets for finishing it. */
  reward: string | null;
  now: number;
  demo: boolean;
  speaking: boolean;
  error: string | null;
  onSpeak: (route: string) => void;
  onAnswer: (action: FocusAction) => void;
};

/** Five minutes on one task with Ishita: she starts, checks in halfway, then asks how it went. */
export function FocusScreen({ focus, reward, now, demo, speaking, error, onSpeak, onAnswer }: Props) {
  // Counted from a fixed start, so it stays right when the phone pauses timers.
  const [startedAt, setStartedAt] = useState(() => Date.now() - focus.elapsedMs);
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setClock(Date.now());
    const timer = setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  // A locked phone would silence the halfway check-in.
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let gone = false;
    void navigator.wakeLock?.request("screen").then(
      (granted) => {
        if (gone) void granted.release();
        else lock = granted;
      },
      () => {},
    );
    return () => {
      gone = true;
      void lock?.release();
    };
  }, []);

  const elapsed = clock - startedAt;
  const part = focusPart(elapsed);
  // After a reload, the line for this part has already been spoken.
  const spoken = useRef(focus.elapsedMs > 5000 ? focusPart(focus.elapsedMs) : null);
  useEffect(() => {
    if (spoken.current === part) return;
    spoken.current = part;
    onSpeak(`/api/focus/${focus.id}/speech?part=${part}`);
  }, [part, focus.id, onSpeak]);

  const { title, line } = FOCUS_LINES[part];
  const sky = skyPart(now);
  const main = "btn btn-main min-h-14 w-full text-lg";
  const second = "btn min-h-14 w-full text-lg";
  const ended = part === "end";
  return (
    <main data-part={sky} className="sky flex flex-1 flex-col overflow-y-auto px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))] text-center">
      <p className="font-semibold">Five minutes on</p>
      <h1 className="text-2xl font-bold leading-snug [overflow-wrap:anywhere]">{focus.title}</h1>
      {reward && <p className="mt-1 font-semibold [overflow-wrap:anywhere]">Your treat after this: {reward}</p>}

      <div className="flex flex-1 flex-col items-center justify-center py-6">
        <div className="relative size-52">
          <svg viewBox="0 0 120 120" aria-hidden="true" className="absolute inset-0 -rotate-90 overflow-visible">
            <circle cx="60" cy="60" r="56" fill="none" stroke="var(--color-ink)" strokeWidth="9" />
            <circle
              cx="60" cy="60" r="56" fill="none" stroke="var(--color-mint)" strokeWidth="4.5"
              strokeDasharray={RING} strokeDashoffset={RING * Math.min(1, elapsed / FOCUS_MS)}
            />
          </svg>
          <div className="absolute inset-7"><Face mood={ended ? "happy" : "calm"} speaking={speaking} moon={sky === "night"} /></div>
        </div>
        <p role="timer" className="mt-4 text-6xl font-extrabold tabular-nums">{timeLeft(elapsed)}</p>
        <div aria-live="polite" className="mt-3 max-w-xs">
          <h2 className="text-2xl font-bold">{title}</h2>
          <p className="mt-1 text-lg">{line}</p>
        </div>
      </div>

      {error && <p role="alert" className="mb-3 rounded-xl border-[2.5px] border-ink bg-white px-4 py-3 font-semibold text-danger">{error}</p>}
      <div className="flex flex-col gap-2">
        <button onClick={() => onAnswer("done")} className={main}>{ended ? "Finished it!" : "I'm done already"}</button>
        {ended && <button onClick={() => onAnswer("more")} className={second}>5 more minutes</button>}
        <button onClick={() => onAnswer("stop")} className={second}>{ended ? "Enough for today" : "Stop for today"}</button>
        {demo && !ended && (
          <button onClick={() => setStartedAt(clock - (part === "start" ? FOCUS_MS / 2 : FOCUS_MS))} className="btn btn-quiet text-current">
            Demo: skip ahead
          </button>
        )}
      </div>
    </main>
  );
}
