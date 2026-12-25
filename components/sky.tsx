import { partOfDay } from "@/lib/dates/part-of-day";
import { Face, type Mood } from "./face";

const HOUR = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hourCycle: "h23" });
const DAY = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long" });

const STARS = [[30, 22], [118, 14], [165, 40], [212, 20], [250, 58], [352, 24], [382, 66], [196, 92], [14, 78]];
const WINDOWS = [[22, 62], [36, 62], [22, 76], [94, 58], [94, 72], [152, 70], [166, 70], [262, 54], [276, 54], [262, 70], [336, 66], [350, 66], [350, 80]];

/** Rooftops with a temple, a dome, water tanks and washing on a line. Windows light up at night. */
function Rooftops() {
  return (
    <svg viewBox="0 0 400 125" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className="rooftops absolute inset-x-0 bottom-0 h-30 w-full">
      <path fill="var(--roof-far)" d="M0 100V60h30V48h34v14h22V44h8v-8h16v8h10v20h26c0-16 10-24 20-28 10 4 20 12 20 28h20V50h40v12h24V40h30v18h26V46h36v14h38v40z" />
      <g fill="var(--roof)">
        <path d="M0 99h400v26H0z" />
        <path d="M0 100V54h14v-9h14v9h20v46zM48 100V74h34v26zM82 100V50h30v50zM112 100V80h28V62h46v38zM186 100V78h10l4-14 6-14 5-12 1-8 1 8 5 12 6 14 4 14h10v22zM238 100V84h14V46h38v54zM290 100V78h32V58h16v-9h14v9h14v42zM366 100V70h34v30z" />
        <path d="M96 50V34M88 38h16M91 43h10" fill="none" stroke="var(--roof)" strokeWidth="2" />
        <path d="M213 30V20l9 3-9 4z" />
      </g>
      <path d="M290 62q16 7 32 0" fill="none" stroke="var(--roof)" strokeWidth="1.5" />
      <path d="M295 64h8v9h-8zM308 65h8v7h-8z" fill="var(--color-mic)" />
      <g fill="var(--window)">{WINDOWS.map(([x, y]) => <rect key={`${x} ${y}`} x={x} y={y} width="6" height="8" rx="1" />)}</g>
    </svg>
  );
}

function Kites() {
  return (
    <svg viewBox="0 0 90 60" aria-hidden="true" className="kites absolute right-28 top-3 w-20">
      <path d="M62 24Q50 40 20 58" fill="none" stroke="currentColor" strokeOpacity="0.4" />
      <path d="M62 2l12 12-12 12-12-12z" fill="#e8442e" />
      <path d="M62 2v24M50 14q12-8 24 0" fill="none" stroke="#fff" strokeOpacity="0.8" strokeWidth="1.5" />
      <path d="M18 14l7 7-7 7-7-7z" fill="#1f8a5b" />
    </svg>
  );
}

type Props = {
  now: number;
  title: string;
  mood: Mood;
  speaking: boolean;
  /** Set on Today, which has room for the date, the rooftops and how much is done. */
  progress?: { done: number; total: number };
};

/** The header is the sky over India right now. The sun, or moon, moves with the part of the day and reacts to the user. */
export function Sky({ now, title, mood, speaking, progress }: Props) {
  const part = now ? partOfDay(Number(HOUR.format(now))) : "morning";
  const night = part === "night";
  return (
    <header
      data-part={part}
      className={`sky relative overflow-hidden px-6 pt-[max(1.25rem,env(safe-area-inset-top))] ${progress ? "sky-tall pb-32" : "pb-12"}`}
    >
      {night && (
        <svg viewBox="0 0 400 120" preserveAspectRatio="xMidYMin slice" aria-hidden="true" className="stars absolute inset-x-0 top-0 w-full" fill="#fff">
          {STARS.map(([x, y], i) => <circle key={x} cx={x} cy={y} r={1 + (i % 3) * 0.5} />)}
        </svg>
      )}
      {progress && !night && <Kites />}
      <div className={progress ? "sky-orb" : "absolute right-5 top-[max(0.75rem,env(safe-area-inset-top))] size-20"}>
        <Face mood={mood === "sleepy" && !night ? "calm" : mood} speaking={speaking} moon={night} />
      </div>
      {progress && <Rooftops />}
      <p className="relative font-display text-xl font-extrabold">KaamAI</p>
      {progress && <p className="sky-date relative mt-4 min-h-6">{now ? DAY.format(now) : ""}</p>}
      <h1 className={`relative font-display font-bold leading-[1.08] ${progress ? "max-w-[10ch] text-[2.75rem]" : "mt-1 max-w-[calc(100%-5rem)] text-[2rem]"}`}>{title}</h1>
      {progress && progress.total > 0 && (
        <div className="relative mt-3 max-w-[11rem]">
          <p className="font-semibold">{progress.done} of {progress.total} done</p>
          <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-current/25">
            <div className="h-full rounded-full bg-current transition-[width] duration-500" style={{ width: `${(100 * progress.done) / progress.total}%` }} />
          </div>
        </div>
      )}
    </header>
  );
}
