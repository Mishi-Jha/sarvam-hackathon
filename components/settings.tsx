import { Contacts } from "./contacts";
import type { PushState, usePush } from "./use-push";
import type { useVoice, VoiceLanguage } from "./use-voice";

const LANGUAGES: { id: VoiceLanguage; label: string; sample: string }[] = [
  { id: "en", label: "English", sample: "Hi, I'm Ishita. Let's get it done." },
  { id: "hi", label: "Hindi", sample: "Hi, मैं इशिता हूँ। चलो, काम निपटाते हैं।" },
];

function Switch(props: { label: string; detail: string; on: boolean; disabled?: boolean; onToggle: () => void }) {
  return (
    <button role="switch" aria-checked={props.on} disabled={props.disabled} onClick={props.onToggle} className="card flex w-full items-center p-5 justify-between gap-4 text-left disabled:cursor-default">
      <span>
        <span className="block text-lg font-bold">{props.label}</span>
        <span className="block text-[0.9375rem] leading-snug text-muted">{props.detail}</span>
      </span>
      <span className={`flex h-8 w-14 shrink-0 items-center rounded-full border-[2.5px] border-ink p-0.5 transition-colors ${props.on ? "bg-mint" : "bg-white"}`}>
        <span className={`size-5.5 rounded-full border-2 border-ink transition-transform ${props.on ? "bg-white" : "bg-ink"} ${props.on ? "translate-x-6" : ""}`} />
      </span>
    </button>
  );
}

type Props = { voice: ReturnType<typeof useVoice>; push: ReturnType<typeof usePush>; demo: boolean; onDemo: () => void };

const PUSH_DETAIL: Record<PushState, string> = {
  loading: "Checking this browser…",
  unsupported: "This browser can't show notifications. Chrome on Android can.",
  install: "On an iPhone, tap Share, then Add to Home Screen. Open KaamAI from there and come back here. Your list may start empty there.",
  blocked: "Notifications are blocked. Allow them for this site in your browser's settings, then load this page again.",
  off: "Get reminders even when KaamAI is closed.",
  on: "Reminders reach you even when KaamAI is closed.",
};

export function Settings({ voice, push, demo, onDemo }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <Switch
        label="Notifications"
        detail={push.busy && push.state === "off" ? "Turning on…" : (push.error ?? PUSH_DETAIL[push.state])}
        on={push.state === "on"}
        disabled={push.busy || (push.state !== "on" && push.state !== "off")}
        onToggle={() => void (push.state === "on" ? push.turnOff() : push.turnOn())}
      />

      <Switch
        label="Spoken replies"
        detail="Ishita answers when you speak, and reads reminders aloud."
        on={voice.enabled}
        onToggle={voice.toggle}
      />

      <fieldset disabled={!voice.enabled} className="card p-5 disabled:opacity-50">
        <legend className="float-left text-lg font-bold">Ishita speaks in</legend>
        <p className="clear-both text-[0.9375rem] text-muted">For reminders, your week and replies in English. Tap one to hear it.</p>
        <div className="mt-3 flex flex-col gap-2">
          {LANGUAGES.map(({ id, label, sample }) => (
            <label key={id} className={`flex min-h-16 cursor-pointer items-center gap-4 rounded-xl border-[2.5px] border-ink px-4 py-3 has-focus-visible:outline-3 ${voice.language === id ? "bg-lilac shadow-hard" : "bg-white"}`}>
              <input type="radio" name="voice-language" value={id} checked={voice.language === id} onChange={() => voice.setLanguage(id)} className="size-5 accent-ink" />
              <span>
                <span className="block font-bold">{label}</span>
                <span className="block text-[0.9375rem] text-muted">{sample}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <section className="card p-5">
        <h2 className="text-lg font-bold">You can speak in</h2>
        <p className="text-[0.9375rem] text-muted">Hindi, Hinglish or English. Ishita answers in the same one.</p>
      </section>

      <Contacts />

      <Switch
        label="Demo mode"
        detail="Fast-forward time to see reminders and what happens when you ignore them. Turning it off returns to the real time."
        on={demo}
        onToggle={onDemo}
      />
    </div>
  );
}
