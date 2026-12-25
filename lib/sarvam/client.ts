import "server-only";
import { SarvamAIClient } from "sarvamai";

let client: SarvamAIClient | undefined;

/** Shared Sarvam client. The key stays on the server and is never logged. */
export function sarvam(): SarvamAIClient {
  const apiSubscriptionKey = process.env.SARVAM_API_KEY;
  if (!apiSubscriptionKey) {
    throw new Error("SARVAM_API_KEY is missing. Add it to .env.");
  }
  client ??= new SarvamAIClient({
    apiSubscriptionKey,
    timeoutInSeconds: 30,
    maxRetries: 2,
  });
  return client;
}
