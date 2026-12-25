import { useId, type ReactNode } from "react";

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
/**
 * Ishita: the sun by day and the moon by night. The face shows what the app is doing, which is also
 * in the text, so screen readers skip it.
 */
export function Face({ mood, speaking = false, moon = false }: { mood: Mood; speaking?: boolean; moon?: boolean }) {
  const id = useId();
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" data-mood={mood} className="face size-full overflow-visible">
      <defs>
        <radialGradient id={id} cx="38%" cy="30%" r="80%">
          <stop offset="0" stopColor="var(--orb-light)" />
          <stop offset="1" stopColor="var(--orb)" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="59" fill="var(--orb-light)" opacity="0.16" />
      <circle cx="60" cy="60" r="52" fill="var(--orb-light)" opacity="0.24" />
      <circle cx="60" cy="60" r="44" fill={`url(#${id})`} />
      {moon && <g fill="#2a2350" opacity="0.07"><circle cx="36" cy="38" r="6" /><circle cx="88" cy="46" r="4" /><circle cx="80" cy="88" r="5" /></g>}
      <g fill="#ff6b4a" opacity="0.28"><ellipse cx="37" cy="69" rx="6" ry="4.5" /><ellipse cx="83" cy="69" rx="6" ry="4.5" /></g>
      <g className="face-ink">
        <g className="face-eyes">{EYES[mood]}</g>
        {mood === "worried" && <path className="line" d="M39 49l12-5M81 49l-12-5" />}
        {speaking ? <ellipse className="face-talk" cx="60" cy="74" rx="7" ry="6" /> : MOUTH[mood]}
      </g>
    </svg>
  );
}
