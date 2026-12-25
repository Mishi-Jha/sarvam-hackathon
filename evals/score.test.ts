import { describe, expect, it } from "vitest";
import type { Understanding } from "@/lib/agent/understand";
import { score, type EvalCase } from "./score";

const result = (dues: (string | null)[], reply: string | null = null): Understanding => ({
  calls: dues.map((due) => ({
    tool: "create_task",
    args: { title: "x", when: { phrase: "kal", day: "kal" } },
    due:
      due === null ? null
      : due === "ask" ? { ok: false, reason: "kal_parso_direction" }
      : { ok: true, due },
  })),
  reply,
  retried: false,
  failed: false,
});
const test = (expected: EvalCase["expect"]): EvalCase => ({
  id: "1", now: "2026-12-26T10:00:00+05:30", input: "x", expect: expected,
});
const task = (due: string | null) => ({ tool: "create_task", due });

describe("score", () => {
  it("matches dates in any order", () => {
    const s = score(test({ calls: [task("2026-12-27"), task(null)] }), result([null, "2026-12-27"]));
    expect(s).toMatchObject({ toolsOk: true, datesOk: 2, datesTotal: 2 });
  });
  it("fails tools on an extra call and dates on a wrong day", () => {
    const s = score(test({ calls: [task("2026-12-27")] }), result(["2026-12-28", null]));
    expect(s).toMatchObject({ toolsOk: false, datesOk: 0, datesTotal: 1 });
  });
  it("counts an unclear date or a text question as asking", () => {
    expect(score(test({ ask: true }), result(["ask"])).toolsOk).toBe(true);
    expect(score(test({ ask: true }), result([], "Kitne rupaye?")).toolsOk).toBe(true);
    expect(score(test({ ask: true }), result(["2026-12-27"])).toolsOk).toBe(false);
  });
});
