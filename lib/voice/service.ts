import "server-only";
import { db } from "@/lib/db";
import type { Language } from "@/lib/language/detect";
import { friendly, RunError } from "@/lib/runs/errors";
import { DAY_MS, limit } from "@/lib/runs/limits";
import { speak, transcribe, VOICE_LANGUAGES, type VoiceLanguage } from "@/lib/sarvam/speech";
import { savedVoice } from "./saved";

export async function voiceLimitReached(sessionId: string): Promise<boolean> {
  const createdAt = { gte: new Date(Date.now() - DAY_MS) };
  const [mine, everyone] = await Promise.all([
    db().voiceCall.count({ where: { sessionId, createdAt } }),
    db().voiceCall.count({ where: { createdAt } }),
  ]);
  return mine >= limit("SESSION_DAILY_VOICE_CALLS", 60) || everyone >= limit("GLOBAL_DAILY_VOICE_CALLS", 300);
}

/** Checks the daily limits, then counts this call. */
async function spend(sessionId: string, kind: "listen" | "speak") {
  if (await voiceLimitReached(sessionId)) {
    throw new RunError(429, "You've reached today's voice limit. You can still type.");
  }
  await db().voiceCall.create({ data: { sessionId, kind } });
}

export async function listen(sessionId: string, audio: Blob): Promise<string> {
  await spend(sessionId, "listen");
  const text = await transcribe(audio).catch((error) => {
    console.error("transcribe failed", (error as Error).message);
    if ((error as { statusCode?: number }).statusCode === 400) {
      throw new RunError(422, "That recording didn't work. Try again?");
    }
    throw friendly(error);
  });
  if (!text) throw new RunError(422, "I didn't hear anything. Try again?");
  return text.slice(0, 500);
}

/** The language asked for in ?lang=, or English. */
export function languageOf(request: Request): VoiceLanguage {
  const lang = new URL(request.url).searchParams.get("lang");
  return VOICE_LANGUAGES.find((l) => l === lang) ?? "en";
}

/** Fixed lines play their saved recording, which is free. The rest is spoken by Bulbul and counts towards the limits.
 * written is the language of the text. voice is what the user picked for text in English. */
export async function say(sessionId: string, text: string, voice: VoiceLanguage, written: Language = "en"): Promise<Response> {
  const saved = savedVoice(text, voice, written);
  if (saved) return new Response(null, { status: 307, headers: { Location: saved, "Cache-Control": "private, no-store" } });
  await spend(sessionId, "speak");
  const audio = await speak(text, voice, written).catch((error) => {
    console.error("speak failed", (error as Error).message);
    throw friendly(error);
  });
  return new Response(new Uint8Array(audio), {
    headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, no-store" },
  });
}
