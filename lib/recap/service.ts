import "server-only";
import { sessionNow } from "@/lib/clock";
import { db } from "@/lib/db";
import { REASONS } from "@/lib/escalation/rules";
import { DAY_MS } from "@/lib/runs/limits";
import { recapOf, RECAP_DAYS, type Outcome, type RecapView, type Stuck } from "./recap";

/** Looks back over this session's last seven days. */
export async function weeklyRecap(sessionId: string): Promise<RecapView> {
  const span = RECAP_DAYS * DAY_MS;
  // Reminders and finished tasks follow the session's clock, which demo mode moves. Sessions use the real one.
  const now = await sessionNow(sessionId);
  const since = new Date(now.getTime() - span);
  const [finished, runs, sessions] = await Promise.all([
    db().task.count({ where: { sessionId, status: "done", doneAt: { gte: since } } }),
    db().agentRun.findMany({
      where: { sessionId, reason: { not: null }, ignoredAt: { gte: since } },
      include: { results: { where: { ok: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db().focusSession.findMany({
      where: { sessionId, outcome: { not: null }, createdAt: { gte: new Date(Date.now() - span) } },
      select: { outcome: true },
    }),
  ]);

  // Answering again about the same reminder is still one time stuck. An approved answer counts over a declined one.
  const answers = new Map<string, (typeof runs)[number]>();
  for (const run of runs) {
    const key = `${run.blockedTaskId} ${run.ignoredAt!.toISOString()}`;
    if (!answers.get(key)?.results.length || run.results.length) answers.set(key, run);
  }
  // "I already did it" means nothing was in the way.
  const alreadyDone = (run: (typeof runs)[number]) =>
    run.results.some((r) => r.tool === "update_task" && (r.args as { args?: { status?: string } }).args?.status === "done");
  const stuckRuns = [...answers.values()].filter((run) => !alreadyDone(run));

  const stepOf = (run: (typeof runs)[number]) => (run.results.find((r) => r.tool === "create_task")?.result as { id?: string } | undefined)?.id;
  const taskIds = stuckRuns.flatMap((run) => [run.blockedTaskId, stepOf(run)].filter((id) => id != null));
  const [tasks, messages] = await Promise.all([
    db().task.findMany({ where: { sessionId, id: { in: taskIds } }, select: { id: true, status: true, doneAt: true, remindAt: true } }),
    db().message.findMany({ where: { sessionId, runId: { in: stuckRuns.map((r) => r.id) } }, select: { runId: true, status: true } }),
  ]);
  const doneAt = new Map(tasks.filter((t) => t.status === "done").map((t) => [t.id, t.doneAt]));

  // Until the reminder comes, the user still has time.
  const outcome = (worked: boolean, taskId: string): Outcome => {
    if (worked) return "worked";
    const task = tasks.find((t) => t.id === taskId);
    return task?.status === "pending" && task.remindAt && task.remindAt > now ? "waiting" : "failed";
  };

  const stuck = stuckRuns.map((run): Stuck => {
    const step = stepOf(run);
    const message = messages.find((m) => m.runId === run.id);
    const taskId = run.blockedTaskId!;
    const ended = doneAt.get(taskId);
    const moved = !step && !message && run.results.some((r) => r.tool === "set_reminder");
    return {
      reason: REASONS.find((r) => r === run.reason) ?? "other",
      step: step ? outcome(doneAt.has(step), step) : null,
      // A message that was thrown away is not waiting for anything.
      message: message ? (message.status === "cancelled" ? "failed" : outcome(message.status === "sent", taskId)) : null,
      time: moved ? outcome(ended != null && ended >= run.ignoredAt!, taskId) : null,
    };
  });
  return recapOf({ finished, stuck, sessions: sessions.map((s) => ({ helped: s.outcome === "done" || s.outcome === "more" })) });
}
