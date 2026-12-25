import "server-only";
import type { z } from "zod";
import { RunError } from "./errors";

/** Runs the handler and turns errors into safe messages. */
export async function respond(run: () => Promise<Response>) {
  try {
    return await run();
  } catch (error) {
    if (error instanceof RunError) return Response.json({ error: error.message }, { status: error.status });
    console.error("request failed", (error as Error).message);
    return Response.json({ error: "Kuch gadbad ho gayi. Phir se try karo." }, { status: 500 });
  }
}

/** respond(), plus a JSON body checked against a schema. */
export async function handle<T>(request: Request, schema: z.ZodType<T>, run: (body: T) => Promise<unknown>) {
  const body = schema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Yeh message samajh nahi aaya." }, { status: 400 });
  return respond(async () => Response.json(await run(body.data)));
}
