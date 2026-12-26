"use client";

import { useState } from "react";
import { istNow } from "@/lib/dates/format";

const KEY = "kaamai-recap-seen";

/** On Sundays, offers the look back once. It is always on the Tasks page too. */
export function RecapNudge({ now, onOpen }: { now: number; onOpen: () => void }) {
  const today = istNow(now).slice(0, 10);
  const [seen, setSeen] = useState(() => localStorage.getItem(KEY));
  if (new Date(`${today}T00:00:00Z`).getUTCDay() !== 0 || seen === today) return null;
  const hide = () => {
    localStorage.setItem(KEY, today);
    setSeen(today);
  };
  return (
    <section className="card bg-lilac p-5">
      <h2 className="text-xl font-extrabold">Your week is ready</h2>
      <p>What stopped you, and what got you moving again.</p>
      <div className="mt-3 flex gap-2">
        <button onClick={() => { hide(); onOpen(); }} className="btn btn-main flex-1">Tell me</button>
        <button onClick={hide} className="btn flex-1">Not now</button>
      </div>
    </section>
  );
}
