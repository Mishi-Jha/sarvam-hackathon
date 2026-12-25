const COLOURS = ["#ff9f1c", "#ffcf4d", "#e8442e", "#ff7f50"];
/** A fixed number from 0 to 1 that looks random. */
const scatter = (i: number, seed: number) => Math.abs(Math.sin((i + 1) * seed) * 9973) % 1;
const PETALS = Array.from({ length: 34 }, (_, i) => ({
  left: `${Math.round(((i + scatter(i, 3.7)) / 34) * 100) - 4}%`,
  background: COLOURS[i % COLOURS.length],
  animationDelay: `${Math.round(scatter(i, 12.9) * 800)}ms`,
  animationDuration: `${Math.round(1300 + scatter(i, 78.2) * 500)}ms`,
}));

/** Marigold petals for a finished task. */
export function Petals() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      {PETALS.map((style, i) => <span key={i} className="petal" style={style} />)}
    </div>
  );
}
