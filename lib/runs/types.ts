import type { Language } from "@/lib/language/detect";

/** Shapes shared by the API and the browser. No server code here. */
export type PlanItemView = {
  tool: string;
  title: string;
  due: string | null;
  /** How it repeats, such as "daily". */
  repeat: string | null;
  deadline: boolean;
  /** Set when this is a payment to the person in title. */
  payment: { upiId: string; amount: number; note: string | null } | null;
  /** The words of a message to the person in title. */
  draft: string | null;
  note: string | null;
  status: string | null;
  newTitle: string | null;
  /** The small step for an ignored task, so Ishita asks what the user gets for finishing it. */
  treatAsk: string | null;
  /** Asks what the user will do it right after. Null when that would not help. */
  afterAsk: string | null;
};

export type RunView =
  | { id: string; status: "needs_answer"; question: { text: string; options: string[]; addContact?: string } }
  | { id: string; status: "needs_approval"; plan: PlanItemView[]; message: string | null; /** "Does this look right?" in the user's language. */ ask: string; /** True for the tour's ready answer, used when the daily limit is reached. */ example?: boolean }
  | { id: string; status: "done"; reply: string; /** A small step that was just saved, to start right away. */ startTaskId?: string };

export type TaskView = { id: string; title: string; status: "pending" | "done"; due: string | null; remindAt: string | null; repeat: string | null; /** The treat for finishing it. */ reward: string | null; /** What the user does right before it. */ after: string | null };

/** A payment that still needs the user: not opened yet, or opened and not confirmed. */
export type PaymentView = {
  id: string;
  runId: string;
  name: string;
  upiId: string;
  amount: number;
  note: string | null;
  status: "prepared" | "opened";
  link: string;
  /** What Ishita answers in. */
  language: Language;
};
export type PaymentAction = "opened" | "paid" | "not_paid" | "cancelled";

/** An approved message that the user has not said they sent. */
export type MessageView = { id: string; runId: string; to: string; text: string; taskId: string; task: string; status: "prepared" | "opened"; language: Language };
/** finished: sent, and that completes the task too. */
export type MessageAction = "opened" | "sent" | "finished" | "not_sent" | "cancelled";

/** Five minutes on a task with Ishita. */
export type FocusView = { id: string; taskId: string; title: string; elapsedMs: number };
export type FocusAction = "done" | "more" | "stop";

/** demoMinutes is how far the demo clock is ahead, or null when demo mode is off. */
export type TaskList = { tasks: TaskView[]; payments: PaymentView[]; messages: MessageView[]; focus: FocusView | null; demoMinutes: number | null; /** The sample task, during the tour. */ tourTaskId: string | null };

export type TaskAction = "done" | "undo" | "snooze" | "restart" | "drop";
export type DemoAction = "on" | "off" | "skip" | "next" | "days";
