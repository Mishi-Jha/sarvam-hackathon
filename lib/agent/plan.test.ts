import { describe, expect, it } from "vitest";
import { buildPlan, needsMoment, type PlanItem } from "./plan";

const tasks = [
  { id: "a", title: "Megha के लिए gift लेना" },
  { id: "b", title: "Bijli ka bill" },
  { id: "c", title: "Paani ka bill" },
];
const done = (task: string) => [{ tool: "update_task", args: { task, status: "done" }, due: null }];

describe("needsMoment", () => {
  const plan = (...tools: string[]) => tools.map((tool) => ({ tool }) as PlanItem);
  it("asks about a single new task, not a list", () => {
    expect(needsMoment(plan("create_task"), false)).toBe(0);
    expect(needsMoment(plan("create_task", "create_task"), false)).toBe(-1);
    expect(needsMoment(plan("prepare_upi"), false)).toBe(-1);
  });
  it("asks about the ignored task, not the small step or a check-in", () => {
    expect(needsMoment(plan("create_task", "set_reminder"), true)).toBe(1);
    expect(needsMoment(plan("draft_message", "set_reminder"), true)).toBe(-1);
    expect(needsMoment(plan("update_task"), true)).toBe(-1);
  });
});

describe("buildPlan", () => {
  it("finds the task the user means", () => {
    expect(buildPlan(done("bijli ka  BILL"), tasks).plan[0].taskId).toBe("b");
  });
  it("asks when several or no tasks match", () => {
    expect(buildPlan(done("bill"), tasks).question?.options).toEqual(["Bijli ka bill", "Paani ka bill"]);
    expect(buildPlan(done("gym"), tasks).question?.options).toHaveLength(3);
  });
  it("asks about an unclear kal instead of planning", () => {
    const result = buildPlan(
      [{
        tool: "create_task",
        args: { title: "Bill", when: { phrase: "kal", day: "kal", direction: "unclear" } },
        due: { ok: false, reason: "kal_parso_direction" },
      }],
      [],
    );
    expect(result.plan).toEqual([]);
    expect(result.question?.options).toContain("Tomorrow");
  });
  const pay = (contact: string, saved: string[]) =>
    buildPlan(
      [{ tool: "prepare_upi", args: { contact, amount: 500 }, due: null }],
      [],
      saved.map((name) => ({ id: name, name, upiId: "saved@upi" })),
    );
  it("takes the UPI ID from the saved contact", () => {
    expect(pay("rahul", ["Rahul"]).plan[0].payee).toEqual({ id: "Rahul", name: "Rahul", upiId: "saved@upi" });
  });
  it("asks for the UPI ID of someone who is not saved", () => {
    const { plan, question } = pay("evil@upi", ["Rahul"]);
    expect([plan, question?.addContact]).toEqual([[], "evil@upi"]);
  });
  it("asks who when the name could be someone else", () => {
    expect(pay("Rahul Sharma", ["Rahul"]).question?.options).toEqual(["Rahul", "Someone else"]);
  });
  it("keeps how a task repeats, and says when it can't", () => {
    const call = (repeats: string, repeat: string | null) =>
      buildPlan([{ tool: "create_task", args: { title: "Gym", repeats }, due: { ok: true, due: "2026-12-28" }, repeat }], []).plan[0];
    expect([call("weekly", "weekly:monday").repeat, call("weekly", "weekly:monday").note]).toEqual(["weekly:monday", null]);
    expect([call("other", null).repeat, call("other", null).note]).toEqual([null, expect.stringContaining("saved once")]);
  });
});
