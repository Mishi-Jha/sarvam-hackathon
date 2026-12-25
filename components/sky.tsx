import type { ReactNode } from "react";

const HOUR = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hourCycle: "h23" });
const DAY = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long" });

function partOfDay(now: number) {
  const hour = Number(HOUR.format(now));
  if (hour >= 5 && hour < 12) return "subah";
  if (hour >= 12 && hour < 17) return "dopahar";
  if (hour >= 17 && hour < 20) return "shaam";
  return "raat";
}

/** The header is the sky over India right now. The sun, or moon, moves with the part of the day. */
export function Sky({ now, title, action }: { now: number; title: string; action: ReactNode }) {
  return (
    <header data-part={now ? partOfDay(now) : "subah"} className="sky relative overflow-hidden px-6 pb-12 pt-[max(1rem,env(safe-area-inset-top))]">
      <span aria-hidden="true" className="sky-orb" />
      <div className="relative flex items-center justify-between">
        <p className="font-display text-xl font-extrabold">DOIT</p>
        {action}
      </div>
      <p className="relative mt-6 min-h-6 text-base">{now ? DAY.format(now) : ""}</p>
      <h1 className="relative max-w-[9ch] font-display text-[2.75rem] font-bold leading-[1.08]">{title}</h1>
    </header>
  );
}
