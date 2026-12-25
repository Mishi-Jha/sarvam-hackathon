/** An error whose message is safe to show to the user. */
export class RunError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

/** Sarvam's status codes: https://docs.sarvam.ai/api/getting-started/errors-troubleshooting */
export function friendly(error: unknown): RunError {
  const status = (error as { statusCode?: number }).statusCode;
  if (status === 429 || status === 503) return new RunError(503, "Sarvam abhi busy hai. Thodi der mein phir try karo.");
  if (status === 402 || status === 403) return new RunError(502, "Sarvam se connect nahi ho paya. API key ya credits check karo.");
  return new RunError(502, "Kuch gadbad ho gayi. Phir se try karo.");
}
