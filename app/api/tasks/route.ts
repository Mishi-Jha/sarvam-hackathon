import { db } from "@/lib/db";
import { dueFromDb } from "@/lib/dates/due";
import { openFocus } from "@/lib/focus/service";
import { LANGUAGES } from "@/lib/language/detect";
import type { MessageView, PaymentView, TaskList, TaskView } from "@/lib/runs/types";
import { currentSession } from "@/lib/session";
import { upiLink } from "@/lib/upi/upi";

const DAY_MS = 24 * 60 * 60_000;

/** Pending tasks, plus anything finished in the last day, payments and messages that still need the user, and the demo clock. */
export async function GET() {
  const sessionId = await currentSession();
  if (!sessionId) return Response.json({ tasks: [], payments: [], messages: [], focus: null, demoMinutes: null, tourTaskId: null } satisfies TaskList);
  const session = await db().session.findUniqueOrThrow({ where: { id: sessionId }, select: { demoMinutes: true, tourTaskId: true } });
  const tasks = await db().task.findMany({
    where: {
      sessionId,
      OR: [{ status: "pending" }, { status: "done", updatedAt: { gte: new Date(Date.now() - DAY_MS) } }],
    },
    orderBy: [{ dueAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
  });
  const payments = await db().payment.findMany({
    where: { sessionId, status: { in: ["prepared", "opened"] } },
    orderBy: { createdAt: "asc" },
  });
  // A draft is only useful while its task is open. Moving the task back to the list brings it back.
  const messages = await db().message.findMany({
    where: { sessionId, status: { in: ["prepared", "opened"] }, task: { status: "pending" } },
    include: { task: { select: { title: true } } },
    orderBy: { createdAt: "asc" },
  });
  const runs = await db().agentRun.findMany({ where: { id: { in: [...messages, ...payments].map((item) => item.runId) } }, select: { id: true, language: true } });
  const languageOf = (runId: string) => LANGUAGES.find((l) => l === runs.find((r) => r.id === runId)?.language) ?? "en";
  return Response.json({
    focus: await openFocus(sessionId),
    messages: messages.map((m): MessageView => ({
      id: m.id, runId: m.runId, to: m.to, text: m.text, taskId: m.taskId, task: m.task.title, status: m.status === "opened" ? "opened" : "prepared", language: languageOf(m.runId),
    })),
    payments: payments.map((p): PaymentView => ({
      id: p.id,
      runId: p.runId,
      name: p.name,
      upiId: p.upiId,
      amount: p.amountPaise / 100,
      note: p.note,
      status: p.status === "opened" ? "opened" : "prepared",
      link: upiLink(p),
      language: languageOf(p.runId),
    })),
    demoMinutes: session.demoMinutes,
    tourTaskId: session.tourTaskId,
    tasks: tasks.map((t): TaskView => ({
      id: t.id,
      title: t.title,
      status: t.status === "done" ? "done" : "pending",
      due: t.dueAt ? dueFromDb(t.dueAt, t.dueHasTime) : null,
      repeat: t.repeat,
      reward: t.reward,
      after: t.after,
      remindAt: t.remindAt ? dueFromDb(t.remindAt, true) : null,
    })),
  } satisfies TaskList);
}
