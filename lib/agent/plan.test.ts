import { describe, expect, it } from "vitest";
import { buildPlan } from "./plan";

const tasks = [
  { id: "a", title: "Megha के लिए gift लेना" },
  { id: "b", title: "Bijli ka bill" },
  { id: "c", title: "Paani ka bill" },
];
const done = (task: string) => [{ tool: "update_task", args: { task, status: "done" }, due: null }];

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
    expect(result.question?.options).toContain("Aane wala kal");
  });
  it("marks tools that are not built", () => {
    const { plan } = buildPlan([{ tool: "prepare_upi", args: { contact: "Bhai", amount: 500 }, due: null }], []);
    expect(plan[0].available).toBe(false);
  });
});
