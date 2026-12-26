import { expect, test } from "vitest";
import { REASONS, type Reason } from "@/lib/escalation/rules";
import { recapOf, spokenRecap, type Stuck } from "./recap";

const stuck = (reason: Reason, rest: Partial<Stuck> = {}): Stuck => ({ reason, step: null, message: null, time: null, ...rest });

test("names the most common reason and what worked best", () => {
  const recap = recapOf({
    finished: 6,
    stuck: [stuck("boring", { step: "worked" }), stuck("boring", { step: "failed" }), stuck("boring", { step: "worked" }), stuck("scared", { message: "worked" })],
    sessions: [{ helped: false }],
  });
  expect(recap.headline).toBe("Boredom got in the way");
  expect(recap.reasons.map((r) => [r.reason, r.count])).toEqual([["boring", 3], ["scared", 1]]);
  expect(recap.ways.map((w) => [w.way, w.worked, w.tried])).toEqual([["step", 2, 3], ["message", 1, 1], ["together", 0, 1]]);
  expect(spokenRecap(recap)).toBe(
    "You finished 6 tasks this week. You got stuck 4 times. What stopped you most was boredom, 3 times. What worked best was a smaller step. It worked 2 out of 3 times. Next week, when you feel stuck, try a smaller step first.",
  );
});

test("a tie is called a tie", () => {
  const recap = recapOf({ finished: 1, stuck: [stuck("boring"), stuck("no_time")], sessions: [] });
  expect(recap.headline).toBe("A mix of things got in the way");
  expect(recap.lines[1]).toBe("You got stuck twice. It was a tie between boredom and having no time.");
});

test("a new time counts as working only if the task got done", () => {
  const ways = recapOf({ finished: 1, stuck: [stuck("no_time", { time: "worked" }), stuck("no_time", { time: "failed" })], sessions: [] }).ways;
  expect(ways).toEqual([{ way: "time", label: "A new reminder time", worked: 1, tried: 2, waiting: 0 }]);
});

test("never claims something worked when nothing did", () => {
  const recap = recapOf({ finished: 0, stuck: [stuck("confused", { step: "failed" })], sessions: [] });
  expect(recap.lines).toEqual(["Nothing is ticked off this week yet.", "You got stuck once. The reason was not knowing where to start.", "Nothing has clicked yet, and that's okay."]);
  expect(recapOf({ finished: 0, stuck: [stuck("boring")], sessions: [] }).lines).toHaveLength(2);
});

test("weeks without a stuck task", () => {
  expect(recapOf({ finished: 3, stuck: [], sessions: [] }).headline).toBe("A smooth week!");
  expect(recapOf({ finished: 0, stuck: [], sessions: [] }).headline).toBe("A fresh start");
});

test("every recap fits in what Ishita can say at once", () => {
  for (const a of REASONS) for (const b of REASONS) for (const message of ["worked", "failed", "waiting"] as const) {
    const list = [a, a, b, b].map((r) => stuck(r, { message, step: "failed" }));
    expect(spokenRecap(recapOf({ finished: 120, stuck: list, sessions: [] })).length).toBeLessThanOrEqual(300);
  }
});

test("a suggestion that still has time is waiting, not failed", () => {
  const recap = recapOf({ finished: 0, stuck: [stuck("scared", { message: "waiting" })], sessions: [] });
  expect(recap.ways).toEqual([{ way: "message", label: "Sending the drafted message", worked: 0, tried: 0, waiting: 1 }]);
  expect(recap.lines.join(" ")).not.toContain("Nothing has clicked");
  // The draft is already there, so she must not offer to write one.
  expect(recap.tip).toBe("Your message is ready. Sending it is the last step.");
});

test("the tip never repeats what has just not worked", () => {
  const tip = (list: Stuck[], sessions: { helped: boolean }[] = []) => recapOf({ finished: 0, stuck: list, sessions }).tip;
  expect(tip([stuck("scared", { message: "failed" })])).toContain("5 minutes together");
  expect(tip([stuck("scared", { message: "failed" })], [{ helped: false }])).toContain("tell me sooner");
  expect(tip([stuck("scared")])).toContain("write the first draft");
});
