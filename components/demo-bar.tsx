import { formatClock } from "@/lib/dates/format";
import type { DemoAction } from "@/lib/runs/types";

/** Always visible in demo mode, so nobody mistakes the fast-forwarded time for the real one. */
export function DemoBar({ now, onChange }: { now: number; onChange: (action: DemoAction) => void }) {
  const button = "min-h-11 flex-1 whitespace-nowrap rounded-full bg-white px-3 font-bold text-ink";
  return (
    <section aria-label="Demo mode" className="relative z-20 bg-ink px-4 pb-3 pt-[max(0.5rem,env(safe-area-inset-top))] text-white">
      <div className="flex items-center justify-between gap-3">
        <p><b>Demo mode</b> {now ? formatClock(now) : ""}</p>
        <button onClick={() => onChange("off")} className="min-h-11 px-2 font-semibold underline underline-offset-4">Exit</button>
      </div>
      <div className="flex gap-2">
        <button onClick={() => onChange("next")} className={button}>Next reminder</button>
        <button onClick={() => onChange("skip")} className={button}>+30 min</button>
      </div>
    </section>
  );
}
