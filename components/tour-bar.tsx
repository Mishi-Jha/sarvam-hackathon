import { EXAMPLE_NOTICE, VOICE_NOTICE } from "@/lib/tour/sample";
import type { TourStep } from "@/lib/tour/step";
import { CloseIcon } from "./icons";

/** What the guide says at each step, and the button that moves on. */
const STEPS: Record<TourStep, { text: string; button: string }> = {
  planned: { text: "Here's a sample task for tomorrow. Let's jump ahead to its reminder.", button: "Jump to the reminder" },
  due: { text: "It's time, and Ishita says so. Now do what we all do: ignore it.", button: "Ignore it for an hour" },
  stuck: { text: "The colour drains away and she asks why. Tell her you're scared of sir's reaction.", button: "Say \"darr lag raha hai\"" },
  over: { text: "That's KaamAI: it finds out why you're stuck and makes the next step easier.", button: "Now try your own task" },
};
const ORDER: TourStep[] = ["planned", "due", "stuck", "over"];

type Props = {
  step: TourStep;
  /** Replaces the step's own text while her answer is on screen. */
  answering: "thinking" | "saving" | "plan" | "example" | "message" | null;
  /** Her last reply was silent because of the daily limit. */
  voiceLimited: boolean;
  busy: boolean;
  onNext: () => void;
  onEnd: () => void;
};

const ANSWERING = {
  thinking: "Sarvam 105B is working out what kind of stuck this is…",
  saving: "Saving…",
  plan: "She drafted the message you were avoiding. Read it below, then approve it.",
  example: EXAMPLE_NOTICE,
  message: "The colour is back. In real life you'd send it now, from your own app.",
};

/** The guide on top of the real app. Everything under it is live, not a recording. */
export function TourBar({ step, answering, voiceLimited, busy, onNext, onEnd }: Props) {
  const { text, button } = STEPS[step];
  const waiting = answering !== null && answering !== "message";
  return (
    <section aria-label="How it works" className="relative z-20 bg-ink px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-white">
      <div className="flex items-start gap-2">
        <div aria-live="polite" className="min-w-0 flex-1">
          <p className="text-[0.8125rem] font-bold text-sun">How it works, {ORDER.indexOf(step) + 1} of {ORDER.length}</p>
          <p className="font-semibold leading-snug">{answering ? ANSWERING[answering] : text}</p>
          {voiceLimited && <p className="mt-1 text-[0.9375rem] leading-snug">{VOICE_NOTICE}</p>}
        </div>
        <button onClick={onEnd} aria-label="End the tour" className="-mr-2 -mt-1 grid size-11 shrink-0 place-items-center"><CloseIcon className="size-5" /></button>
      </div>
      {!waiting && (
        <button onClick={onNext} disabled={busy} className="mt-2 min-h-12 w-full rounded-lg bg-sun px-3 font-bold text-ink disabled:opacity-60">{button}</button>
      )}
    </section>
  );
}
