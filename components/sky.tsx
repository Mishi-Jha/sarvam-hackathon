import { partOfDay } from "@/lib/dates/part-of-day";
import { Face, type Mood } from "./face";

const HOUR = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hourCycle: "h23" });
const DAY = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long" });

const STARS = [[30, 22], [118, 14], [165, 40], [212, 20], [250, 58], [352, 24], [382, 66], [196, 92], [14, 78]];
const WINDOWS = [[40, 80], [48, 80], [130, 76], [140, 76], [130, 84], [256, 84], [266, 84], [336, 74], [346, 74], [346, 82]];
const RING = 2 * Math.PI * 14;

/** The part of the day it is in India. Morning until the page knows the time. */
export const skyPart = (now: number) => (now ? partOfDay(Number(HOUR.format(now))) : "morning");

/** A quiet skyline of domes, towers and a temple. Windows light up after dark. */
function Rooftops() {
  return (
    <svg viewBox="0 0 400 130" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className="rooftops absolute inset-x-0 -bottom-7 h-32 w-full stroke-ink" strokeWidth="2.5" strokeLinejoin="round">
      <path fill="var(--roof-far)" d="M-5 130V72h22V54h22v18h16V46q0-4 4-4h16q4 0 4 4v26h16c0-17 13-25 22-33 9 8 22 16 22 33h20V58h26v14h14V42l12-9 12 9v30h22V52q0-4 4-4h20q4 0 4 4v20h18c0-14 10-20 17-26 7 6 17 12 17 26h70v58z" />
      <path fill="var(--roof)" d="M-5 130V86h32V74h26v12h12q2-14 14-14t14 14h22V70h34v16h12q4-20 14-26 6-6 7-17 1 11 7 17 10 6 14 26h16V78h28v8h12q2-15 15-15t15 15h16V68h28v18h18V76h30v10h40v44z" />
      <g fill="var(--window)">{WINDOWS.map(([x, y]) => <rect key={`${x} ${y}`} x={x} y={y} width="5" height="6" strokeWidth="1.5" />)}</g>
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
  const part = skyPart(now);
  const night = part === "night";
  return (
    <header
      data-part={part}
      className={`sky relative overflow-hidden px-6 pt-[max(1.25rem,env(safe-area-inset-top))] ${progress ? "sky-tall pb-24" : "pb-5"}`}
    >
      {night && (
        <svg viewBox="0 0 400 120" preserveAspectRatio="xMidYMin slice" aria-hidden="true" className="stars absolute inset-x-0 top-0 w-full" fill="#fff">
          {STARS.map(([x, y], i) => <circle key={x} cx={x} cy={y} r={0.8 + (i % 3) * 0.4} />)}
        </svg>
      )}
      {progress && <Rooftops />}
      <div className={progress ? "sky-orb" : "absolute right-5 top-[max(1rem,env(safe-area-inset-top))] size-20"}>
        <Face mood={mood === "sleepy" && !night ? "calm" : mood} speaking={speaking} moon={night} />
      </div>
      <p className="relative text-sm font-bold">
        KaamAI
        {progress && now ? <span className="ml-2 inline-block border-l border-current/40 pl-2 font-medium leading-none">{DAY.format(now)}</span> : null}
      </p>
      <h1 className={`relative mt-2 font-extrabold leading-[1.05] ${progress ? "min-h-[2lh] max-w-[9ch] text-[2.5rem]" : "max-w-[calc(100%-6rem)] text-[1.875rem]"}`}>{title}</h1>
      {progress && progress.total > 0 && (
        <p className="relative mt-3 inline-flex items-center gap-2 rounded-lg border-[2.5px] border-ink bg-white pb-1 pl-2 pr-3 pt-1.5 text-sm font-bold text-ink shadow-hard">
          <svg viewBox="0 0 36 36" aria-hidden="true" className="-mt-1 size-6 -rotate-90 fill-none" strokeWidth="5">
            <circle cx="18" cy="18" r="14" stroke="#d9d4e3" />
            {progress.done > 0 && <circle cx="18" cy="18" r="14" stroke="var(--color-leaf)" strokeLinecap="round" strokeDasharray={RING} strokeDashoffset={RING * (1 - progress.done / progress.total)} className="transition-[stroke-dashoffset] duration-500" />}
          </svg>
          {progress.done} of {progress.total} done
        </p>
      )}
    </header>
  );
}
