import { z } from "zod";
import { buildPlan } from "@/lib/agent/plan";
import type { Understanding } from "@/lib/agent/understand";
import { registry } from "@/lib/tools/registry";

const DUE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;

const expectedCall = z.strictObject({
  tool: z.string().refine((name) => registry.has(name), "Unknown tool name"),
  // Omit to skip the date check; null = no date; "ask" = the app should ask which date.
  due: z.union([z.string().regex(DUE), z.literal("ask"), z.null()]).optional(),
});

export const caseSchema = z.strictObject({
  id: z.string().min(1),
  now: z.iso.datetime({ offset: true }),
  input: z.string().min(1),
  // Titles of tasks the user already has.
  tasks: z.array(z.string().min(1)).optional(),
  expect: z.union([
    z.strictObject({ calls: z.array(expectedCall).min(1) }),
    z.strictObject({ ask: z.literal(true) }),
  ]),
});
export const casesSchema = z.array(caseSchema).superRefine((cases, ctx) => {
  const ids = cases.map((c) => c.id);
  const repeated = ids.find((id, i) => ids.indexOf(id) !== i);
  if (repeated) ctx.addIssue({ code: "custom", message: `Duplicate id "${repeated}"` });
});

export type EvalCase = z.infer<typeof caseSchema>;
export type Score = { toolsOk: boolean; datesOk: number; datesTotal: number; actual: string };

type Actual = { tool: string; due: string | null };

const show = (calls: { tool: string; due?: string | null }[]) =>
  calls.map((c) => `${c.tool}(${c.due === undefined ? "any" : (c.due ?? "no date")})`).join(", ");

export const describeExpected = (c: EvalCase) =>
  "ask" in c.expect ? "ask the user" : show(c.expect.calls);

export function score(test: EvalCase, result: Understanding): Score {
  const actual: Actual[] = result.calls.map((c) => ({
    tool: c.tool,
    due: c.due === null ? null : c.due.ok ? c.due.due : "ask",
  }));
  // The same check the app makes, so an unknown task or unclear date counts as asking.
  const tasks = (test.tasks ?? []).map((title, i) => ({ id: String(i), title }));
  const asked = actual.length ? buildPlan(result.calls, tasks).question !== null : Boolean(result.reply);
  const text = actual.length ? show(actual) + (asked ? " and asked a question" : "") : `reply: ${result.reply ?? "(empty)"}`;

  if ("ask" in test.expect) {
    return { toolsOk: asked && !result.failed, datesOk: 0, datesTotal: 0, actual: text };
  }

  const expected = test.expect.calls;
  const names = (calls: { tool: string }[]) => calls.map((c) => c.tool).sort().join();
  const unused = [...actual];
  let datesOk = 0;
  // Each expected date must be matched by a different call to the same tool, in any order.
  for (const want of expected) {
    if (want.due === undefined) continue;
    const i = unused.findIndex((c) => c.tool === want.tool && c.due === want.due);
    if (i >= 0) {
      unused.splice(i, 1);
      datesOk++;
    }
  }
  return {
    toolsOk: names(expected) === names(actual),
    datesOk,
    datesTotal: expected.filter((c) => c.due !== undefined).length,
    actual: text,
  };
}
