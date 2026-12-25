/** An error whose message is safe to show to the user. */
export class RunError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

/** Sarvam's status codes: https://docs.sarvam.ai/api/getting-started/errors-troubleshooting */
export function friendly(error: unknown): RunError {
  const status = (error as { statusCode?: number }).statusCode;
  if (status === 429 || status === 503) return new RunError(503, "Sarvam is busy right now. Try again in a moment.");
  if (status === 402 || status === 403) return new RunError(502, "Couldn't connect to Sarvam. Check the API key and credits.");
  return new RunError(502, "Something went wrong. Please try again.");
}
