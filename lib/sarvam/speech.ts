import "server-only";
import { sarvam } from "./client";

// https://docs.sarvam.ai/api-reference/speech-to-text/transcribe
export const STT_MODEL = "saaras:v4";
// https://docs.sarvam.ai/api-reference/text-to-speech/convert
export const TTS_MODEL = "bulbul:v4-flash";
/** A warm companion voice made for mixed Hindi and English. */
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

const count = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0;

/** Bulbul reads Romanised Hindi badly, so mostly-Roman text is changed to Devanagari first. */
async function toSpokenScript(text: string): Promise<string> {
  if (count(text, /\p{Script=Devanagari}/gu) >= count(text, /[a-z]/gi)) return text;
  const response = await sarvam().text.transliterate({
    input: text,
    source_language_code: "en-IN",
    target_language_code: "hi-IN",
  });
  return response.transliterated_text;
}

const MAX_SPOKEN = 300;

/** Returns MP3 audio. */
export async function speak(text: string): Promise<Buffer> {
  const plain = text.replace(/["•]/g, " ").replace(/\s*\n\s*/g, ", ").replace(/\s+/g, " ").trim();
  const response = await sarvam().textToSpeech.convert({
    text: await toSpokenScript(plain.slice(0, MAX_SPOKEN)),
    language_code: "hi-IN",
    model: TTS_MODEL,
    speaker: VOICE,
    output_audio_codec: "mp3",
    enable_preprocessing: true,
  });
  const audio = response.audios[0];
  if (!audio) throw new Error("Sarvam returned no audio.");
  return Buffer.from(audio, "base64");
}
