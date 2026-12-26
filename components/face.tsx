import type { ReactNode } from "react";

export type Mood = "calm" | "sleepy" | "listening" | "thinking" | "worried" | "happy";

const EYES: Record<Mood, ReactNode> = {
  calm: <><ellipse cx="46" cy="56" rx="4" ry="5.5" /><ellipse cx="74" cy="56" rx="4" ry="5.5" /></>,
  listening: <><ellipse cx="46" cy="55" rx="5" ry="7" /><ellipse cx="74" cy="55" rx="5" ry="7" /></>,
  thinking: <><ellipse cx="49" cy="51" rx="4" ry="5" /><ellipse cx="77" cy="51" rx="4" ry="5" /></>,
  worried: <><ellipse cx="46" cy="59" rx="4" ry="5" /><ellipse cx="74" cy="59" rx="4" ry="5" /></>,
  sleepy: <path className="line" d="M40 56q6 5 12 0M68 56q6 5 12 0" />,
  happy: <path className="line" d="M39 58q7-9 14 0M67 58q7-9 14 0" />,
};
const MOUTH: Record<Mood, ReactNode> = {
  calm: <path className="line" d="M50 70q10 9 20 0" />,
  listening: <ellipse cx="60" cy="74" rx="4" ry="4.5" />,
  thinking: <path className="line" d="M54 74q7-3 13 0" />,
  worried: <path className="line" d="M51 77q9-8 18 0" />,
  sleepy: <path className="line" d="M55 72q5 3 10 0" />,
  happy: <path d="M46 68h28q-2 15-14 15t-14-15z" />,
};
/** A sun with sharp points: 16 long and short corners around the middle. */
const BURST = Array.from({ length: 32 }, (_, i) => {
  const angle = (i * Math.PI) / 16;
  const reach = i % 2 ? 44 : 57;
  return `${(60 + reach * Math.cos(angle)).toFixed(1)},${(60 + reach * Math.sin(angle)).toFixed(1)}`;
}).join(" ");

/**
 * Ishita: the sun by day and the moon by night. The face shows what the app is doing, which is also
 * in the text, so screen readers skip it.
 */
export function Face({ mood, speaking = false, moon = false }: { mood: Mood; speaking?: boolean; moon?: boolean }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" data-mood={mood} className="face size-full overflow-visible">
      {moon ? <circle cx="65" cy="65" r="46" className="fill-ink" /> : <polygon points={BURST} className="fill-ink" transform="translate(5 5)" />}
      <g className="stroke-ink" strokeWidth="4" strokeLinejoin="round">
        {!moon && <polygon points={BURST} className="fill-mic" />}
        <circle cx="60" cy="60" r={moon ? 46 : 38} fill="var(--orb)" />
      </g>
      {moon && <g className="fill-ink" opacity="0.14"><circle cx="34" cy="38" r="6" /><circle cx="88" cy="42" r="4" /><circle cx="82" cy="88" r="5" /></g>}
      <g className="fill-pink"><ellipse cx="38" cy="69" rx="6" ry="4.5" /><ellipse cx="82" cy="69" rx="6" ry="4.5" /></g>
      <g className="face-ink">
        <g className="face-eyes">{EYES[mood]}</g>
        {mood === "worried" && <path className="line" d="M39 49l12-5M81 49l-12-5" />}
        {speaking ? <ellipse className="face-talk" cx="60" cy="74" rx="7" ry="6" /> : MOUTH[mood]}
      </g>
    </svg>
  );
}
