import { RunError } from "@/lib/runs/errors";
import { respond } from "@/lib/runs/http";
import { ensureSession } from "@/lib/session";
import { listen } from "@/lib/voice/service";

const MAX_BYTES = 2_000_000;

export const maxDuration = 60;

export function POST(request: Request) {
  return respond(async () => {
    if (Number(request.headers.get("content-length")) > MAX_BYTES) throw new RunError(413, "Recording bahut lambi hai.");
    const audio = (await request.formData().catch(() => null))?.get("audio");
    if (!(audio instanceof Blob) || !audio.type.startsWith("audio/") || !audio.size || audio.size > MAX_BYTES) {
      throw new RunError(400, "Recording theek se nahi aayi. Phir se bolo?");
    }
    return Response.json({ text: await listen(await ensureSession(), audio) });
  });
}
