import { expect, test } from "vitest";
import type { TaskView } from "@/lib/runs/types";
import { groupTasks } from "./tasks";

const task = (id: string, due: string | null, status: TaskView["status"] = "pending"): TaskView => ({ id, title: id, status, due, remindAt: due && `${due.slice(0, 10)}T09:00`, repeat: null, reward: null, after: null });
const now = Date.parse("2026-12-31T22:00:00+05:30");
const ids = (tasks: TaskView[]) => tasks.map((t) => t.id);

test("puts every task in exactly one group, across a year end", () => {
  const all = [
    task("late", "2026-12-30"), task("today", "2026-12-31T23:00"), task("tomorrow", "2027-01-01T00:30"),
    task("day after", "2027-01-02"), task("next month", "2027-02-10"), task("someday", null), task("finished", "2026-12-31", "done"),
  ];
  const { today, tomorrow, later, undated, done, upcoming } = groupTasks(all, now);
  expect(ids(today)).toEqual(["late", "today"]);
  expect(ids(tomorrow)).toEqual(["tomorrow"]);
  expect(ids(later)).toEqual(["day after", "next month"]);
  expect(ids(undated)).toEqual(["someday"]);
  expect(ids(done)).toEqual(["finished"]);
  expect(ids(upcoming)).toEqual(["tomorrow", "day after", "next month"]);
});
