import type { Level } from "@/lib/escalation/level";
import type { TaskView } from "@/lib/runs/types";

/** Where the tour is. It follows the sample task, so it stays right whatever the user taps. */
export type TourStep = "planned" | "due" | "stuck" | "over";

export function tourStep(task: TaskView | undefined, level: Level): TourStep {
  // Its reminder starts at the due time, and moves only once the user has done something about it.
  if (!task || task.status === "done" || task.remindAt !== task.due) return "over";
  if (level === "none") return "planned";
  return level === "grey" || level === "fresh" ? "stuck" : "due";
}
