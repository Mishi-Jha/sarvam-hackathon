import { RunError } from "@/lib/runs/errors";
import { respond } from "@/lib/runs/http";
import { startPhotoRun } from "@/lib/runs/service";
import { ensureSession } from "@/lib/session";

/** Vercel accepts requests of up to 4.5 MB. The app makes photos smaller than this before sending them. */
const MAX_BYTES = 4_000_000;

export const maxDuration = 120;

/** The type from the file's first bytes, because the name and header can say anything. */
async function imageType(file: Blob): Promise<string | null> {
  const head = Buffer.from(await file.slice(0, 8).arrayBuffer()).toString("hex");
  return head.startsWith("ffd8ff") ? "image/jpeg" : head === "89504e470d0a1a0a" ? "image/png" : null;
}

/** A photo of a notice, assignment or bill in, a plan to approve out. The photo is not stored. */
export function POST(request: Request) {
  return respond(async () => {
    if (Number(request.headers.get("content-length")) > MAX_BYTES + 10_000) throw new RunError(413, "That photo is too large.");
    const photo = (await request.formData().catch(() => null))?.get("photo");
    if (!(photo instanceof Blob) || !photo.size) throw new RunError(400, "That photo didn't come through. Try again?");
    if (photo.size > MAX_BYTES) throw new RunError(413, "That photo is too large.");
    const type = await imageType(photo);
    if (!type) throw new RunError(415, "I can read photos (JPEG or PNG) only.");
    return Response.json(await startPhotoRun(await ensureSession(), new Blob([photo], { type })));
  });
}
