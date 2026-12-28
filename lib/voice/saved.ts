import { createHash } from "node:crypto";
import { askWhatIsBlocking, itsTimeFor } from "@/lib/escalation/rules";
import { FOCUS_LINES, FOCUS_PARTS, spokenFocus } from "@/lib/focus/session";
import { LANGUAGES, type Language } from "@/lib/language/detect";
import { phrases } from "@/lib/language/phrases";
import { recapOf, spokenRecap } from "@/lib/recap/recap";
import type { VoiceLanguage } from "@/lib/sarvam/speech";
import { sampleAnswer, TOUR_TASK } from "@/lib/tour/sample";

type Line = { text: string; written: Language };

/** What the app says in the same words every time. scripts/save-voice.ts records them once, so they cost nothing to play. */
export const FIXED_LINES: Line[] = [
  { text: itsTimeFor(TOUR_TASK), written: "en" },
  { text: askWhatIsBlocking(TOUR_TASK), written: "en" },
  ...FOCUS_PARTS.map((part): Line => ({ text: spokenFocus(FOCUS_LINES[part]), written: "en" })),
  { text: spokenRecap(recapOf({ finished: 0, stuck: [], sessions: [] })), written: "en" },
  ...LANGUAGES.flatMap((written) => {
    const say = phrases(written);
    return [say.fallback, say.tellMore, say.tangled, say.notOpen, say.whyAgain, say.stillImportant, say.noTasks, say.whichTask, say.whoToPay, `${sampleAnswer(written).message} ${say.look}`]
      .map((text): Line => ({ text, written }));
  }),
];

/** The name comes from the words, so a changed line can never play its old recording. */
export function savedPath({ text, written }: Line, voice: VoiceLanguage): string {
  // The chosen voice only matters for text in English.
  const spokenIn = written === "en" ? `en-${voice}` : written;
  return `/voice/saved/${createHash("sha256").update(`${spokenIn}|${text}`).digest("hex").slice(0, 16)}.mp3`;
}

/** The recording of a fixed line, or null when it has to be spoken by Bulbul. */
export function savedVoice(text: string, voice: VoiceLanguage, written: Language): string | null {
  const line = FIXED_LINES.find((l) => l.text === text && l.written === written);
  return line ? savedPath(line, voice) : null;
}
