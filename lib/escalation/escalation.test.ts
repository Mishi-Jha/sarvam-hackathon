import { describe, expect, it, vi } from "vitest";
import { toolDefinitions } from "@/lib/tools/registry";
import { diagnose, diagnosisSchema, type Diagnosis } from "./diagnose";
import { levelOf } from "./level";
import { propose } from "./propose";

const NOW = new Date("2026-12-26T19:00:00+05:30");
const task = { id: "a", title: "Report likhna" };
const at = (minutesAgo: number) => new Date(NOW.getTime() - minutesAgo * 60_000);

describe("levelOf", () => {
  it.each([[-1, "none"], [0, "due"], [29, "due"], [30, "faded"], [59, "faded"], [60, "grey"], [2879, "grey"], [2880, "fresh"]] as const)(
    "%i minutes ignored is %s", (minutes, level) => expect(levelOf(at(minutes), NOW)).toBe(level),
  );
  it("offers a fresh start on a task that is days late, even with a new reminder", () => {
    expect(levelOf(at(1), NOW, "2026-12-24T18:00")).toBe("fresh");
    expect(levelOf(at(1), NOW, "2026-12-25")).toBe("due");
    expect(levelOf(at(-1), NOW, "2026-12-20")).toBe("none");
  });
  it("never escalates a task with no reminder", () => expect(levelOf(null, NOW)).toBe("none"));
});

const says = (d: Partial<Diagnosis>): Diagnosis => ({ reason: "boring", action: "keep", message: "ok", small_step: "5 minute report", ...d });
const plan = (d: Partial<Diagnosis>, now = NOW, asked = false) =>
  propose(says(d), task, now, asked).plan.map((p) => [p.tool, p.title, p.due]);

describe("propose", () => {
  it("gives boring and confused a small step now and keeps the original for tomorrow", () => {
    const expected = [["create_task", "5 minute report", "2026-12-26T19:05"], ["set_reminder", "Report likhna", "2026-12-27T09:00"]];
    expect(plan({ reason: "boring" })).toEqual(expected);
    expect(plan({ reason: "confused" })).toEqual(expected);
  });
  it("moves the original to a better time when there is a pattern", () =>
    expect(propose(says({}), task, NOW, false, "08:00").plan[1].due).toBe("2026-12-27T08:00"));
  it("gives no_time a slot at 9 pm, tonight or tomorrow", () => {
    expect(plan({ reason: "no_time" })[0][2]).toBe("2026-12-26T21:00");
    const late = plan({ reason: "no_time" }, new Date("2026-12-26T22:00:00+05:30"));
    expect(late.map((p) => p[2])).toEqual(["2026-12-27T21:00", "2026-12-28T09:00"]);
  });
  it("uses the user's own time when they give one", () => {
    expect(plan({ reason: "no_time", when: { phrase: "kal shaam", day: "kal", part: "shaam" } })).toEqual([
      ["set_reminder", "Report likhna", "2026-12-27T18:00"],
    ]);
  });
  it("asks once for other, then moves the task", () => {
    expect(propose(says({ reason: "other" }), task, NOW, false).question?.options).toHaveLength(2);
    expect(plan({ reason: "other" }, NOW, true)).toEqual([["set_reminder", "Report likhna", "2026-12-27T09:00"]]);
  });
  it("closes the task when it is done or dropped", () => {
    expect(propose(says({ action: "done" }), task, NOW, false).plan[0].args.status).toBe("done");
    expect(propose(says({ reason: "other", action: "drop" }), task, NOW, false).plan[0].args.status).toBe("cancelled");
  });
});

describe("scared", () => {
  const draft = { to: "Sharma sir", text: "Hello sir, may I have more time?" };
  it("offers a message to send now, and checks in half an hour later", () => {
    const [message, reminder] = propose(says({ reason: "scared", draft }), task, NOW, false).plan;
    expect([message.tool, message.title, message.args.text, message.taskId, message.requiresApproval]).toEqual(["draft_message", "Sharma sir", draft.text, "a", true]);
    expect([reminder.tool, reminder.due]).toEqual(["set_reminder", "2026-12-26T19:30"]);
  });
  it("keeps the user's own time beside the message", () =>
    expect(plan({ reason: "scared", draft, when: { phrase: "kal shaam", day: "kal", part: "shaam" } })[1][2]).toBe("2026-12-27T18:00"));
  it("falls back to a small step when there is nobody to write to", () =>
    expect(plan({ reason: "scared" })[0][0]).toBe("create_task"));
  it("ignores a message for any other reason", () => expect(plan({ reason: "boring", draft })[0][0]).toBe("create_task"));
  it("rejects blanks left in the message", () => {
    const parse = (text: string) => diagnosisSchema.safeParse(says({ reason: "scared", draft: { to: "sir", text } })).success;
    expect(parse("Hello sir, I need [number] days.")).toBe(false);
    expect(parse(draft.text)).toBe(true);
  });
  it("is never offered to the model as a tool", () =>
    expect(toolDefinitions().map((t) => t.function.name)).not.toContain("draft_message"));
});

describe("diagnose", () => {
  const call = (args: string) => ({
    content: null,
    toolCalls: [{ id: "1", type: "function" as const, function: { name: "report_blocker", arguments: args } }],
  });
  const good = call(JSON.stringify(says({})));
  it("retries once with the error", async () => {
    const chat = vi.fn().mockResolvedValueOnce(call('{"reason":"lazy"}')).mockResolvedValueOnce(good);
    expect((await diagnose("x", [], chat))?.reason).toBe("boring");
    expect(JSON.stringify(chat.mock.calls[1][0])).toContain("Invalid:");
  });
  it("gives up after two invalid replies", async () => {
    const chat = vi.fn().mockResolvedValue({ content: "It is boring", toolCalls: [] });
    expect(await diagnose("x", [], chat)).toBeNull();
    expect(chat).toHaveBeenCalledTimes(2);
  });
});
