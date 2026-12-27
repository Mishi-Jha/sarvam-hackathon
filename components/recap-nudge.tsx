"use client";

import { useEffect, useState } from "react";
import { istNow } from "@/lib/dates/format";
import type { RecapView } from "@/lib/recap/recap";
import { api } from "./api";

const KEY = "kaamai-recap-seen";

/** On Sundays, offers the look back once, if there is anything to look back on. It is always in My Week too. */
export function RecapNudge({ now, onOpen }: { now: number; onOpen: () => void }) {
  const today = istNow(now).slice(0, 10);
  const [seen, setSeen] = useState(() => localStorage.getItem(KEY));
  const offer = new Date(`${today}T00:00:00Z`).getUTCDay() === 0 && seen !== today;
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (offer) api<RecapView>("/api/recap", { cache: "no-store" }).then((r) => setReady(r.finished + r.stuck > 0), () => {});
  }, [offer]);
  if (!offer || !ready) return null;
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
