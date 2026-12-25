import { Contacts } from "./contacts";
import type { useVoice, VoiceLanguage } from "./use-voice";

const LANGUAGES: { id: VoiceLanguage; label: string; sample: string }[] = [
  { id: "en", label: "English", sample: "Hi, I'm Ishita. Let's get it done." },
  { id: "hi", label: "Hindi", sample: "Hi, मैं इशिता हूँ। चलो, काम निपटाते हैं।" },
];

function Switch(props: { label: string; detail: string; on: boolean; onToggle: () => void }) {
  return (
    <button role="switch" aria-checked={props.on} onClick={props.onToggle} className="flex min-h-14 w-full items-center justify-between gap-4 text-left">
      <span>
        <span className="block text-lg font-bold">{props.label}</span>
        <span className="block text-muted">{props.detail}</span>
      </span>
      <span className={`flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors ${props.on ? "bg-leaf" : "bg-muted"}`}>
        <span className={`size-6 rounded-full bg-white transition-transform ${props.on ? "translate-x-6" : ""}`} />
      </span>
    </button>
  );
}

type Props = { voice: ReturnType<typeof useVoice>; demo: boolean; onDemo: () => void };

export function Settings({ voice, demo, onDemo }: Props) {
  return (
    <div className="flex flex-col gap-8 px-6 pb-8 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <h1 className="font-display text-4xl font-bold">Settings</h1>

      <Switch
        label="Spoken replies"
        detail="Ishita answers when you speak, and reads reminders aloud."
        on={voice.enabled}
        onToggle={voice.toggle}
      />

      <fieldset disabled={!voice.enabled} className="disabled:opacity-50">
        <legend className="text-lg font-bold">Ishita speaks in</legend>
        <p className="text-muted">Tap one to hear it. The text on screen stays in English.</p>
        <div className="mt-3 flex flex-col gap-2">
          {LANGUAGES.map(({ id, label, sample }) => (
            <label key={id} className={`flex min-h-16 cursor-pointer items-center gap-4 rounded-2xl border-2 px-4 py-3 has-focus-visible:outline-3 ${voice.language === id ? "border-ink bg-mist" : "border-line"}`}>
              <input type="radio" name="voice-language" value={id} checked={voice.language === id} onChange={() => voice.setLanguage(id)} className="size-5 accent-ink" />
              <span>
                <span className="block font-bold">{label}</span>
                <span className="block text-muted">{sample}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <section>
        <h2 className="text-lg font-bold">You can speak in</h2>
        <p className="text-muted">Hindi, Hinglish or English, whichever voice you choose.</p>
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
