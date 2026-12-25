import "server-only";
import { db } from "@/lib/db";
import { friendly, RunError } from "@/lib/runs/errors";
import { DAY_MS, limit } from "@/lib/runs/limits";
import { speak, transcribe } from "@/lib/sarvam/speech";

/** Checks the daily limits, then counts this call. */
async function spend(sessionId: string, kind: "listen" | "speak") {
  const createdAt = { gte: new Date(Date.now() - DAY_MS) };
  const [mine, everyone] = await Promise.all([
    db().voiceCall.count({ where: { sessionId, createdAt } }),
    db().voiceCall.count({ where: { createdAt } }),
  ]);
  if (mine >= limit("SESSION_DAILY_VOICE_CALLS", 60) || everyone >= limit("GLOBAL_DAILY_VOICE_CALLS", 300)) {
    throw new RunError(429, "Aaj ki voice limit poori ho gayi. Likh kar bata sakte ho.");
  }
  await db().voiceCall.create({ data: { sessionId, kind } });
}

export async function listen(sessionId: string, audio: Blob): Promise<string> {
  await spend(sessionId, "listen");
  const text = await transcribe(audio).catch((error) => {
    console.error("transcribe failed", (error as Error).message);
    if ((error as { statusCode?: number }).statusCode === 400) {
      throw new RunError(422, "Recording samajh nahi aayi. Phir se bolo?");
    }
    throw friendly(error);
  });
  if (!text) throw new RunError(422, "Kuch sunai nahi diya. Phir se bolo?");
  return text.slice(0, 500);
}

export async function say(sessionId: string, text: string): Promise<Response> {
  await spend(sessionId, "speak");
  const audio = await speak(text).catch((error) => {
    console.error("speak failed", (error as Error).message);
    throw friendly(error);
  });
  return new Response(new Uint8Array(audio), {
    headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, no-store" },
  });
}
