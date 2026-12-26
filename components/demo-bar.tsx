import { formatClock } from "@/lib/dates/format";
import type { DemoAction } from "@/lib/runs/types";
import { CloseIcon } from "./icons";

/** Always visible in demo mode, so nobody mistakes the fast-forwarded time for the real one. */
export function DemoBar({ now, onChange }: { now: number; onChange: (action: DemoAction) => void }) {
  const button = "min-h-11 whitespace-nowrap rounded-lg bg-sun px-3 text-sm font-bold text-ink";
  return (
    <section aria-label="Demo mode" className="relative z-20 flex items-center gap-1.5 bg-ink px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-white">
      <p className="min-w-0 flex-1 pl-1 text-[0.8125rem] leading-tight">
        <b className="block font-semibold">Demo mode</b>
        {now ? formatClock(now) : ""}
      </p>
      <button onClick={() => onChange("next")} className={button}>Next reminder</button>
      <button onClick={() => onChange("skip")} className={button}>+30 min</button>
      <button onClick={() => onChange("off")} aria-label="Exit" className="grid size-11 shrink-0 place-items-center"><CloseIcon className="size-5" /></button>
    </section>
  );
}
