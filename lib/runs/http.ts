import "server-only";
import type { z } from "zod";
import { RunError } from "./service";

/** Parses the JSON body, runs the handler and turns errors into safe messages. */
export async function handle<T>(request: Request, schema: z.ZodType<T>, run: (body: T) => Promise<unknown>) {
  const body = schema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Yeh message samajh nahi aaya." }, { status: 400 });
  try {
    return Response.json(await run(body.data));
  } catch (error) {
    if (error instanceof RunError) return Response.json({ error: error.message }, { status: error.status });
    console.error("request failed", (error as Error).message);
    return Response.json({ error: "Kuch gadbad ho gayi. Phir se try karo." }, { status: 500 });
  }
}
