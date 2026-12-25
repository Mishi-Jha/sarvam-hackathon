import { z } from "zod";
import { whenSchema } from "@/lib/dates/when";

export type ToolContext = { sessionId: string; now: Date };

export type Tool<S extends z.ZodType = z.ZodType> = {
  name: string;
  description: string;
  schema: S;
  requiresApproval: boolean;
  /** True when a past date makes sense, e.g. listing yesterday's tasks. */
  allowPast?: boolean;
  execute: (args: z.infer<S>, context: ToolContext) => Promise<unknown>;
};

const defineTool = <S extends z.ZodType>(tool: Tool<S>) => tool as unknown as Tool;

const notBuilt = (phase: number) => async (): Promise<never> => {
  throw new Error(`This tool is not implemented until Phase ${phase}.`);
};

const taskRef = z.string().min(1).describe("Which existing task, in the user's words");

const tools: Tool[] = [
  defineTool({
    name: "create_task",
    description:
      "Add ONE new task. Call once per task. If the user gives a time, or asks to be reminded about something new, put it in 'when'; do not also call set_reminder.",
    schema: z.strictObject({
      title: z.string().min(1).max(200).describe("Short action, in the user's own language and script"),
      when: whenSchema.optional().describe("Only if the user said when"),
      repeats: z.boolean().optional().describe("true if they want it regularly: 'roz', 'har Monday'"),
    }),
    requiresApproval: true,
    execute: notBuilt(1),
  }),
  defineTool({
    name: "update_task",
    description:
      "Change a task that already exists: mark it done or cancelled, rename it, or move its date. Use for 'ho gaya', 'cancel kar do', 'aage badha do'. Do not call list_tasks first; the app finds the task.",
    schema: z
      .strictObject({
        task: taskRef,
        status: z.enum(["pending", "done", "cancelled"]).optional(),
        title: z.string().min(1).max(200).optional().describe("New title, only when renaming"),
        when: whenSchema.optional().describe("New date, only when rescheduling"),
      })
      .refine((a) => a.status || a.title || a.when, "Give at least one of status, title or when"),
    requiresApproval: true,
    execute: notBuilt(1),
  }),
  defineTool({
    name: "list_tasks",
    description: "Show the user's existing tasks. Use for questions such as 'aaj kya karna hai?'.",
    schema: z.strictObject({
      status: z.enum(["pending", "done", "all"]).default("pending"),
      when: whenSchema.optional().describe("Only if they asked about a particular day"),
    }),
    requiresApproval: false,
    allowPast: true,
    execute: notBuilt(1),
  }),
  defineTool({
    name: "set_reminder",
    description:
      "Set or change the reminder time of a task that ALREADY exists. For something new, use create_task with 'when'.",
    schema: z.strictObject({ task: taskRef, when: whenSchema }),
    requiresApproval: true,
    execute: notBuilt(2),
  }),
  defineTool({
    name: "prepare_upi",
    description:
      "Prepare a UPI payment to a saved contact when the user wants to send money now. Never moves money. A payment to make later is a create_task.",
    schema: z.strictObject({
      contact: z.string().min(1).describe("Name or relation as spoken: 'Rahul', 'bhai', 'mummy'. The app matches it to a saved contact, so a relation is enough. Never a UPI ID or phone number"),
      amount: z.number().positive().max(100_000).describe("Rupees"),
      note: z.string().max(80).optional(),
    }),
    requiresApproval: true,
    execute: notBuilt(4),
  }),
];

export const registry: ReadonlyMap<string, Tool> = new Map(tools.map((t) => [t.name, t]));

/** Tool definitions in the shape the Sarvam chat API expects. */
export function toolDefinitions() {
  return tools.map((tool) => {
    const { $schema: _dialect, ...parameters } = z.toJSONSchema(tool.schema, { io: "input" });
    void _dialect;
    return {
      type: "function" as const,
      function: { name: tool.name, description: tool.description, parameters },
    };
  });
}
