export type Mood = "calm" | "sleepy" | "listening" | "thinking" | "worried" | "happy";

const EYES: Record<Mood, React.ReactNode> = {
  calm: <><ellipse cx="46" cy="56" rx="4" ry="5.5" /><ellipse cx="74" cy="56" rx="4" ry="5.5" /></>,
  listening: <><ellipse cx="46" cy="55" rx="5" ry="7" /><ellipse cx="74" cy="55" rx="5" ry="7" /></>,
  thinking: <><ellipse cx="49" cy="51" rx="4" ry="5" /><ellipse cx="77" cy="51" rx="4" ry="5" /></>,
  worried: <><ellipse cx="46" cy="59" rx="4" ry="5" /><ellipse cx="74" cy="59" rx="4" ry="5" /></>,
  sleepy: <path className="line" d="M40 56q6 5 12 0M68 56q6 5 12 0" />,
  happy: <path className="line" d="M39 58q7-9 14 0M67 58q7-9 14 0" />,
};
const MOUTH: Record<Mood, React.ReactNode> = {
  calm: <path className="line" d="M50 70q10 9 20 0" />,
  listening: <ellipse cx="60" cy="74" rx="4" ry="4.5" />,
  thinking: <path className="line" d="M54 74q7-3 13 0" />,
  worried: <path className="line" d="M51 77q9-8 18 0" />,
  sleepy: <path className="line" d="M55 72q5 3 10 0" />,
  happy: <path d="M46 68h28q-2 15-14 15t-14-15z" />,
};
const RAYS = Array.from({ length: 12 }, (_, i) => i * 30);

/** The sun or moon in the header. Its face shows what the app is doing, so it is decoration for screen readers. */
export function Face({ mood, speaking, moon }: { mood: Mood; speaking: boolean; moon: boolean }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" data-mood={mood} className="face size-full overflow-visible">
      {moon ? (
        <circle cx="60" cy="60" r="50" fill="var(--orb)" opacity="0.18" />
      ) : (
        <g className="face-rays" stroke="var(--orb)" strokeWidth="6" strokeLinecap="round">
          {RAYS.map((angle) => <path key={angle} d="M60 11V3" transform={`rotate(${angle} 60 60)`} />)}
        </g>
      )}
      <circle cx="60" cy="60" r="41" fill="var(--orb)" />
      {moon && <g fill="#1c1a3a" opacity="0.1"><circle cx="38" cy="38" r="6" /><circle cx="87" cy="45" r="4" /><circle cx="78" cy="88" r="5" /></g>}
      <g fill="#e8442e" opacity="0.32"><circle cx="36" cy="69" r="6" /><circle cx="84" cy="69" r="6" /></g>
      <g className="face-ink">
        <g className="face-eyes">{EYES[mood]}</g>
        {mood === "worried" && <path className="line" d="M39 49l12-5M81 49l-12-5" />}
        {speaking ? <ellipse className="face-talk" cx="60" cy="74" rx="8" ry="7" /> : MOUTH[mood]}
      </g>
    </svg>
  );
}
