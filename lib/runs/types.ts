/** Shapes shared by the API and the browser. No server code here. */
export type PlanItemView = {
  tool: string;
  title: string;
  due: string | null;
  deadline: boolean;
  available: boolean;
  note: string | null;
  status: string | null;
  newTitle: string | null;
};

export type RunView =
  | { id: string; status: "needs_answer"; question: { text: string; options: string[] } }
  | { id: string; status: "needs_approval"; plan: PlanItemView[]; message: string | null }
  | { id: string; status: "done"; reply: string };

export type TaskView = { id: string; title: string; status: "pending" | "done"; due: string | null; remindAt: string | null };

/** demoMinutes is how far the demo clock is ahead, or null when demo mode is off. */
export type TaskList = { tasks: TaskView[]; demoMinutes: number | null };

export type TaskAction = "done" | "undo" | "snooze";
export type DemoAction = "on" | "off" | "skip" | "next";
