import "server-only";
import { setTimeout as sleep } from "node:timers/promises";
import { sarvam } from "./client";

const POLL_MS = 1500;
const GIVE_UP_MS = 75_000;
const FINISHED = new Set(["completed", "partially_completed", "failed", "rejected"]);

/**
 * Sarvam Document AI, Extract: reads one photo with Sarvam Vision and fills in the schema.
 * https://docs.sarvam.ai/doc-ai/extract/overview
 * The default language setting reads Hindi and English pages, so the user is not asked which it is.
 */
export async function extractFromPhoto(photo: Blob, schema: object, key: string): Promise<Record<string, unknown>> {
  const job = await sarvam().docAi.extract({
    // The same key makes a retry return the first job, so a page is never paid for twice.
    "Idempotency-Key": key,
    file: [{ data: photo, filename: photo.type === "image/png" ? "photo.png" : "photo.jpg", contentType: photo.type }],
    schema: JSON.stringify(schema),
    output_format: "json",
    mode: "basic",
  });
  const giveUp = Date.now() + GIVE_UP_MS;
  let { status } = job;
  while (!FINISHED.has(status)) {
    if (Date.now() > giveUp) throw new Error(`Document job ${job.job_id} took too long.`);
    await sleep(POLL_MS);
    ({ status } = await sarvam().docAi.getStatus(job.job_id));
  }
  if (status === "failed" || status === "rejected") throw new Error(`Document job ${job.job_id} ${status}.`);
  return (await sarvam().docAi.getResults(job.job_id) as { result: Record<string, unknown> }).result;
}
