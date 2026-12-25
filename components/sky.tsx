const HOUR = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hourCycle: "h23" });
const DAY = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long" });

function partOfDay(now: number) {
  const hour = Number(HOUR.format(now));
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 20) return "evening";
  return "night";
}

type Props = {
  now: number;
  title: string;
  done: number;
  total: number;
  /** Shorter, with only the title, to leave room for a question below. */
  compact: boolean;
};

/** The header is the sky over India right now. The sun, or moon, moves with the part of the day. */
export function Sky({ now, title, done, total, compact }: Props) {
  return (
    <header data-part={now ? partOfDay(now) : "morning"} className="sky relative overflow-hidden px-6 pb-14 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <span aria-hidden="true" className="sky-orb" />
      <p className="relative font-display text-xl font-extrabold">KaamAI</p>
      {!compact && <p className="relative mt-6 min-h-6">{now ? DAY.format(now) : ""}</p>}
      <h1 className={`relative font-display font-bold leading-[1.08] ${compact ? "mt-1 text-[2rem]" : "max-w-[10ch] text-[2.75rem]"}`}>{title}</h1>
      {total > 0 && !compact && (
        <div className="relative mt-4 flex max-w-[15rem] items-center gap-3">
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-current/25">
            <div className="h-full rounded-full bg-current transition-[width] duration-500" style={{ width: `${(100 * done) / total}%` }} />
          </div>
          <p className="font-semibold">{done} of {total} done</p>
        </div>
      )}
    </header>
  );
}
