import type { ReactNode } from "react";
import type { RecapView } from "@/lib/recap/recap";
import { SoundIcon } from "./icons";

const MAX_BLOCKS = 7;

/** One block for each time: filled when it counts, dashed while it is waiting. The words next to it say the same. */
function Blocks({ filled, total, waiting = 0, colour }: { filled: number; total: number; waiting?: number; colour: string }) {
  return (
    <span aria-hidden="true" className="flex flex-wrap gap-1.5">
      {Array.from({ length: Math.min(total + waiting, MAX_BLOCKS) }, (_, i) => (
        <span key={i} className={`size-5 rounded-md border-[2.5px] border-ink ${i < filled ? colour : "bg-white"} ${i >= total ? "border-dashed" : ""}`} />
      ))}
    </span>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card p-5">
      <h2 className="text-xl font-extrabold">{title}</h2>
      <ul className="mt-3 flex flex-col gap-4">{children}</ul>
    </section>
  );
}

const Row = ({ label, count, children }: { label: string; count: string; children: ReactNode }) => (
  <li className="flex flex-col gap-1.5">
    <p className="flex items-baseline justify-between gap-3">
      <span className="font-bold">{label}</span>
      <span className="shrink-0 text-[0.9375rem] font-semibold text-muted">{count}</span>
    </p>
    {children}
  </li>
);

type Props = {
  recap: RecapView | null;
  failed: boolean;
  canSpeak: boolean;
  speaking: boolean;
  onSpeak: () => void;
  onRetry: () => void;
};

/** The last seven days: what stopped the user, what helped, and one thing to try. */
export function WeekPage({ recap, failed, canSpeak, speaking, onSpeak, onRetry }: Props) {
  const tile = "card flex-1 p-4";
  if (!recap) {
    return failed ? (
      <section role="alert" className="card bg-peach p-5">
        <h2 className="text-lg font-bold">Your week didn&apos;t load</h2>
        <p>Check your internet and try again.</p>
        <button onClick={onRetry} className="btn mt-3 w-full">Load again</button>
      </section>
    ) : (
      <p className="thinking text-lg font-semibold">Looking back at your week…</p>
    );
  }
  return (
    <>
      <p className="px-1 text-sm font-bold">Your last 7 days</p>
      <div className="flex gap-3">
        <p className={`${tile} bg-mint`}><b className="block text-4xl font-extrabold">{recap.finished}</b> finished</p>
        <p className={`${tile} bg-pink`}><b className="block text-4xl font-extrabold">{recap.stuck}</b> {recap.stuck === 1 ? "time" : "times"} stuck</p>
      </div>
      {canSpeak && (
        <button onClick={onSpeak} disabled={speaking} className="btn btn-main min-h-13 w-full">
          <SoundIcon className="size-5" />
          {speaking ? "Ishita is speaking…" : "Hear it from Ishita"}
        </button>
      )}
      {recap.reasons.length > 0 && (
        <Card title="What stopped you">
          {recap.reasons.map((r) => (
            <Row key={r.reason} label={r.label} count={r.count === 1 ? "1 time" : `${r.count} times`}>
              <Blocks filled={r.count} total={r.count} colour="bg-mic" />
            </Row>
          ))}
        </Card>
      )}
      {recap.ways.length > 0 && (
        <Card title="What you tried">
          {recap.ways.map((w) => (
            <Row key={w.way} label={w.label} count={[w.tried > 0 && `worked ${w.worked} of ${w.tried}`, w.waiting > 0 && (w.tried + w.waiting > 1 ? `${w.waiting} waiting` : "waiting")].filter(Boolean).join(", ")}>
              <Blocks filled={w.worked} total={w.tried} waiting={w.waiting} colour="bg-mint" />
            </Row>
          ))}
        </Card>
      )}
      <section className="card bg-lilac p-5">
        <h2 className="text-sm font-bold">Ishita&apos;s tip</h2>
        <p className="mt-1 text-lg font-bold leading-snug">{recap.tip}</p>
      </section>
    </>
  );
}
