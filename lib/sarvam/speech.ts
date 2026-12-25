import "server-only";
import { sarvam } from "./client";

// https://docs.sarvam.ai/api-reference/speech-to-text/transcribe
export const STT_MODEL = "saaras:v4";
// https://docs.sarvam.ai/api-reference/text-to-speech/convert
export const TTS_MODEL = "bulbul:v4-flash";
/** Ishita: a warm companion voice made for mixed Hindi and English. */
export const VOICE = "ishita_enhi_companion";

/** Clips can be at most 30 seconds. codemix keeps English words in English. */
export async function transcribe(audio: Blob): Promise<string> {
  const contentType = audio.type.split(";")[0];
  const extension = contentType.split("/")[1] ?? "webm";
  // Browsers label clips "audio/webm;codecs=opus", which Sarvam rejects. The SDK sends the
  // blob's own type, so the clip needs a new blob with the plain one.
  const data = new Blob([await audio.arrayBuffer()], { type: contentType });
  const response = await sarvam().speechToText.transcribe({
    file: { data, filename: `speech.${extension}`, contentType },
    model: STT_MODEL,
    mode: "codemix",
    language_code: "hi-IN",
  });
  return response.transcript.trim();
}

export const VOICE_LANGUAGES = ["en", "hi"] as const;
export type VoiceLanguage = (typeof VOICE_LANGUAGES)[number];

// Hindi uses "kal" for both tomorrow and yesterday, so "tomorrow or yesterday?" would be
// translated as "kal or kal?". These say which one is meant.
const DAY_WORDS: [RegExp, string][] = [
  [/\bday after tomorrow\b/gi, "आने वाला परसों"],
  [/\bday before yesterday\b/gi, "बीता हुआ परसों"],
  [/\btomorrow\b/gi, "आने वाला कल"],
  [/\byesterday\b/gi, "बीता हुआ कल"],
];

/** App text is English. Mayura turns it into everyday Hindi, keeping common English words. */
async function toHindi(text: string): Promise<string> {
  // https://docs.sarvam.ai/api-reference/text/translate-text
  const response = await sarvam().text.translate({
    input: DAY_WORDS.reduce((t, [pattern, hindi]) => t.replace(pattern, hindi), text),
    source_language_code: "en-IN",
    target_language_code: "hi-IN",
    model: "mayura:v1",
    mode: "code-mixed",
    speaker_gender: "Female",
  });
  return response.translated_text;
}

const MAX_SPOKEN = 300;

/** Returns MP3 audio. */
export async function speak(text: string, language: VoiceLanguage): Promise<Buffer> {
  const clean = text.replace(/["•]/g, " ").replace(/\s*\n\s*/g, ", ").replace(/\s+/g, " ").trim();
  const plain = clean.slice(0, MAX_SPOKEN);
  const response = await sarvam().textToSpeech.convert({
    text: language === "hi" ? await toHindi(plain) : plain,
    language_code: language === "hi" ? "hi-IN" : "en-IN",
    model: TTS_MODEL,
    speaker: VOICE,
    output_audio_codec: "mp3",
    enable_preprocessing: true,
  });
  const audio = response.audios[0];
  if (!audio) throw new Error("Sarvam returned no audio.");
  return Buffer.from(audio, "base64");
}
