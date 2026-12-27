import { expect, it } from "vitest";
import type { TaskView } from "@/lib/runs/types";
import { tourStep } from "./step";

const at = "2026-12-27T10:00";
const task: TaskView = { id: "a", title: "x", status: "pending", due: at, remindAt: at, repeat: null, reward: null, after: null };

it("follows the sample task", () => {
  expect((["none", "due", "faded", "grey"] as const).map((level) => tourStep(task, level))).toEqual(["planned", "due", "due", "stuck"]);
});
it("is over once the user has dealt with it, in any way", () => {
  expect(tourStep({ ...task, remindAt: "2026-12-27T11:30" }, "none")).toBe("over");
  expect(tourStep({ ...task, status: "done" }, "none")).toBe("over");
  expect(tourStep(undefined, "none")).toBe("over");
});
