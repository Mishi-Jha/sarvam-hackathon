"use client";

import { useState } from "react";
import { BellIcon } from "./icons";
import type { usePush } from "./use-push";

const KEY = "kaamai-push-asked";

/** Offers notifications once there is something to remind about. "Not now" is remembered. */
export function PushNudge({ push }: { push: ReturnType<typeof usePush> }) {
  const [hidden, setHidden] = useState(() => localStorage.getItem(KEY) === "no");
  if (hidden || (push.state !== "off" && push.state !== "install")) return null;
  const install = push.state === "install";
  return (
    <section className="card bg-mint p-5">
      <div className="flex gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl border-[2.5px] border-ink bg-white"><BellIcon className="size-5" /></span>
        <div>
          <h2 className="font-bold">Get reminders when KaamAI is closed</h2>
          <p className="text-[0.9375rem]">
            {install ? "On an iPhone, first tap Share, then Add to Home Screen. Open KaamAI from there and turn on notifications in Settings." : "I'll send a notification when it's time."}
          </p>
        </div>
      </div>
      {push.error && <p role="alert" className="mt-2 font-semibold text-danger">{push.error}</p>}
      <div className="mt-3 flex gap-2">
        {!install && <button onClick={() => void push.turnOn()} disabled={push.busy} className="btn btn-main flex-1">{push.busy ? "Turning on…" : "Turn on"}</button>}
        <button
          onClick={() => {
            localStorage.setItem(KEY, "no");
            setHidden(true);
          }}
          className="btn flex-1"
        >
          {install ? "Got it" : "Not now"}
        </button>
      </div>
    </section>
  );
}
