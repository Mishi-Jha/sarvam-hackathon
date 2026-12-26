"use client";

import type { ReactNode } from "react";
import type { RecapView } from "@/lib/recap/recap";
import { CloseIcon, SoundIcon } from "./icons";
import { Face } from "./face";
import { skyPart } from "./sky";

const MAX_BLOCKS = 7;

/** One block for each time, filled when it counts. The words next to it say the same. */
function Blocks({ filled, total, colour }: { filled: number; total: number; colour: string }) {
  return (
    <span aria-hidden="true" className="flex flex-wrap gap-1.5">
      {Array.from({ length: Math.min(total, MAX_BLOCKS) }, (_, i) => (
        <span key={i} className={`size-5 rounded-md border-[2.5px] border-ink ${i < filled ? colour : "bg-white"}`} />
      ))}
    </span>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card p-5">
      <h2 className="text-xl font-extrabold">{title}</h2>
      <ul className="mt-3 flex flex-col gap-4">{children}</ul>
    </section>
  );
}

const Row = ({ label, count, children }: { label: string; count: string; children: ReactNode }) => (
  <li className="flex flex-col gap-1.5">
    <p className="flex items-baseline justify-between gap-3">
      <span className="font-bold">{label}</span>
      <span className="shrink-0 text-[0.9375rem] font-semibold text-muted">{count}</span>
    </p>
    {children}
  </li>
);

type Props = { recap: RecapView; now: number; speaking: boolean; canSpeak: boolean; onSpeak: () => void; onClose: () => void };

/** The last seven days: what stopped the user, what helped, and one thing to try. Ishita says it aloud. */
export function RecapScreen({ recap, now, speaking, canSpeak, onSpeak, onClose }: Props) {
  const sky = skyPart(now);
  const tile = "card flex-1 p-4";
  return (
    <main className="flex flex-1 flex-col overflow-y-auto">
      <header data-part={sky} className="sky relative shrink-0 border-b-[3px] border-ink px-6 pb-6 pt-[max(1.25rem,env(safe-area-inset-top))]">
        <button onClick={onClose} aria-label="Close" className="absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] grid size-12 place-items-center"><CloseIcon /></button>
        <div className="size-24"><Face mood={recap.stuck ? "calm" : "happy"} speaking={speaking} moon={sky === "night"} /></div>
        <p className="mt-3 text-sm font-bold">Your last 7 days</p>
        <h1 className="mt-1 text-[2.25rem] font-extrabold leading-[1.05]">{recap.headline}</h1>
      </header>
      <div className="flex flex-1 flex-col gap-5 bg-canvas px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5">
        <div className="flex gap-3">
          <p className={`${tile} bg-mint`}><b className="block text-4xl font-extrabold">{recap.finished}</b> finished</p>
          <p className={`${tile} bg-pink`}><b className="block text-4xl font-extrabold">{recap.stuck}</b> {recap.stuck === 1 ? "time" : "times"} stuck</p>
        </div>
        {recap.reasons.length > 0 && (
          <Card title="What stopped you">
            {recap.reasons.map((r) => (
              <Row key={r.reason} label={r.label} count={r.count === 1 ? "1 time" : `${r.count} times`}>
                <Blocks filled={r.count} total={r.count} colour="bg-mic" />
              </Row>
            ))}
          </Card>
        )}
        {recap.ways.length > 0 && (
          <Card title="What you tried">
            {recap.ways.map((w) => (
              <Row key={w.way} label={w.label} count={`worked ${w.worked} of ${w.tried}`}>
                <Blocks filled={w.worked} total={w.tried} colour="bg-mint" />
              </Row>
            ))}
          </Card>
        )}
        <section className="card bg-lilac p-5">
          <h2 className="text-sm font-bold">Ishita&apos;s tip</h2>
          <p className="mt-1 text-lg font-bold leading-snug">{recap.tip}</p>
        </section>
        <div className="mt-auto flex gap-2">
          {canSpeak && <button onClick={onSpeak} className="btn min-h-13 flex-1"><SoundIcon className="size-5" />Say it again</button>}
          <button onClick={onClose} className="btn btn-main min-h-13 flex-1">Done</button>
        </div>
      </div>
    </main>
  );
}
