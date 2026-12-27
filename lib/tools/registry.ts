import { z } from "zod";
import { sessionNow } from "@/lib/clock";
import { db } from "@/lib/db";
import { dayRange, dueToDb } from "@/lib/dates/due";
import { WEEKDAYS, whenSchema } from "@/lib/dates/when";
import { finishTask, reopenTask } from "@/lib/tasks/finish";
import type { Contact } from "@/lib/upi/upi";

export type ToolContext = { sessionId: string; runId: string };

/** A validated call whose date and target task have been worked out in code. */
export type ResolvedCall<Args> = { args: Args; due: string | null; taskId: string | null; remindAt: string | null; payee: Contact | null; repeat: string | null; reward: string | null; after: string | null };

export type Tool<S extends z.ZodType = z.ZodType> = {
  name: string;
  description: string;
  schema: S;
  requiresApproval: boolean;
  /** True when only the app's own rules may use it, so the model is never offered it. */
  internal?: boolean;
  /** True when a past date makes sense, e.g. listing yesterday's tasks. */
  allowPast?: boolean;
  execute: (call: ResolvedCall<z.infer<S>>, context: ToolContext) => Promise<unknown>;
};

const defineTool = <S extends z.ZodType>(tool: Tool<S>) => tool as unknown as Tool;

export const MAX_MESSAGE = 1000;

const taskRef = z.string().min(1).describe("Which existing task, in the user's words");

const tools: Tool[] = [
  defineTool({
    name: "create_task",
    description:
      "Add ONE new task. Call once per task. If the user gives a time, or asks to be reminded about something new, put it in 'when'; do not also call set_reminder.",
    schema: z.strictObject({
      title: z.string().min(1).max(200).describe("Short action in the user's own language and script, without the time words: 'Friday se pehle form bharna hai' becomes 'form bharna'"),
      when: whenSchema.optional().describe("Only if the user said when"),
      repeats: z
        .enum(["daily", "weekly", "monthly", "other"])
        .optional()
        .describe("Only if they want it regularly. daily: 'roz', 'har din', 'daily'. weekly: 'har Monday', 'weekdays'. monthly: 'har mahine 5 tareekh'. other: any other pattern, such as 'har 2 din' or 'har ghante'. 'when' then holds just the clock time, the date for monthly, or when to start"),
      repeat_on: z.array(z.enum(WEEKDAYS)).max(7).optional().describe("For weekly: every weekday they named. Monday to Friday for 'weekdays'"),
    }),
    requiresApproval: true,
    execute: ({ args, due, remindAt, repeat, reward, after }, { sessionId }) =>
      db().task.create({
        data: { sessionId, title: args.title, reward, after, repeat: due && repeat, ...dueToDb(due), remindAt: dueToDb(remindAt).dueAt },
      }),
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
    execute: async ({ args, due, taskId, remindAt }, { sessionId }) => {
      if (!taskId) throw new Error("No matching task.");
      // The sessionId filter stops one user from changing another user's task.
      const now = await sessionNow(sessionId);
      const { count } = await db().task.updateMany({
        where: { id: taskId, sessionId },
        data: {
          // Cancelling also ends a task that repeats, because only a finished one adds the next.
          status: args.status === "cancelled" ? args.status : undefined,
          title: args.title,
          ...(args.when ? { ...dueToDb(due), remindAt: dueToDb(remindAt).dueAt } : {}),
        },
      });
      if (!count) throw new Error("The task no longer exists.");
      if (args.status === "done") await db().$transaction((tx) => finishTask(tx, sessionId, taskId, now));
      if (args.status === "pending") await db().$transaction((tx) => reopenTask(tx, sessionId, taskId));
      return { taskId, reward: (await db().task.findUniqueOrThrow({ where: { id: taskId } })).reward };
    },
  }),
  defineTool({
    name: "list_tasks",
    description: "Show the user's existing tasks. Use only when they ask to see tasks, such as 'aaj kya karna hai?'. Never use it to look something up before another call.",
    schema: z.strictObject({
      status: z.enum(["pending", "done", "all"]).default("pending"),
      when: whenSchema.optional().describe("Only if they asked about a particular day"),
    }),
    requiresApproval: false,
    allowPast: true,
    execute: ({ args, due }, { sessionId }) =>
      db().task.findMany({
        where: {
          sessionId,
          status: args.status === "all" ? undefined : args.status,
          dueAt: due ? dayRange(due) : undefined,
        },
        orderBy: [{ dueAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
        take: 50,
      }),
  }),
  defineTool({
    name: "set_reminder",
    description:
      "Set or change the reminder time of a task that ALREADY exists. For something new, use create_task with 'when'.",
    schema: z.strictObject({ task: taskRef, when: whenSchema }),
    requiresApproval: true,
    execute: async ({ taskId, remindAt, after }, { sessionId }) => {
      if (!taskId || !remindAt) throw new Error("No matching task or time.");
      const { count } = await db().task.updateMany({
        where: { id: taskId, sessionId, status: "pending" },
        data: { remindAt: dueToDb(remindAt).dueAt, after: after ?? undefined },
      });
      if (!count) throw new Error("The task is no longer pending.");
      return { taskId, remindAt };
    },
  }),
  defineTool({
    name: "prepare_upi",
    description:
      "Prepare a UPI payment to a saved contact when the user wants to send money now. Never moves money. A payment to make later is a create_task.",
    schema: z.strictObject({
      contact: z.string().min(1).describe("Name or relation as spoken: 'Rahul', 'bhai', 'mummy'. The app matches it to a saved contact, so a relation is enough. Never a UPI ID or phone number"),
      amount: z.number().min(1).max(100_000).refine((n) => Math.round(n * 100) / 100 === n, "At most 2 decimals").describe("Rupees"),
      note: z.string().max(80).optional().describe("What it is for, only if the user said so"),
    }),
    requiresApproval: true,
    execute: async ({ args, payee }, { sessionId, runId }) => {
      // The payee must still be the saved contact the user saw when they approved.
      const contact = payee && (await db().contact.findFirst({ where: { id: payee.id, sessionId, upiId: payee.upiId } }));
      if (!contact) throw new Error("The contact changed after approval.");
      return db().payment.create({
        data: {
          sessionId, runId, name: contact.name, upiId: contact.upiId,
          amountPaise: Math.round(args.amount * 100), note: args.note,
        },
      });
    },
  }),
  defineTool({
    name: "draft_message",
    description: "A message the user approved. The app never sends it; the user does, from their own messaging app.",
    schema: z.strictObject({ to: z.string().min(1).max(60), text: z.string().min(1).max(MAX_MESSAGE) }),
    requiresApproval: true,
    internal: true,
    execute: ({ args, taskId }, { sessionId, runId }) => {
      if (!taskId) throw new Error("No matching task.");
      return db().message.create({ data: { sessionId, runId, taskId, to: args.to, text: args.text } });
    },
  }),
];

export const registry: ReadonlyMap<string, Tool> = new Map(tools.map((t) => [t.name, t]));

/** Tool definitions in the shape the Sarvam chat API expects. The repeat options are left out unless they may be needed. */
export function toolDefinitions(repeating = false) {
  return tools.filter((tool) => !tool.internal).map((tool) => {
    const { $schema: _dialect, ...parameters } = z.toJSONSchema(tool.schema, { io: "input" });
    void _dialect;
    if (!repeating) {
      delete parameters.properties?.repeats;
      delete parameters.properties?.repeat_on;
    }
    return {
      type: "function" as const,
      function: { name: tool.name, description: tool.description, parameters },
    };
  });
}
