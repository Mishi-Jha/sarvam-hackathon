import "server-only";
import { Command } from "@langchain/langgraph";
import { sessionNow } from "@/lib/clock";
import { db } from "@/lib/db";
import { levelOf } from "@/lib/escalation/level";
import { QUICK_ANSWERS, REASONS, RULES } from "@/lib/escalation/rules";
import { detectLanguage } from "@/lib/language/detect";
import { phrases } from "@/lib/language/phrases";
import { PAGE_SCHEMA, readPage } from "@/lib/photo/page";
import { extractFromPhoto } from "@/lib/sarvam/documents";
import { agentGraph, type Approval, type Pause } from "@/lib/agent/graph";
import { needsMoment } from "@/lib/agent/plan";
import { friendly, RunError } from "./errors";
import { DAY_MS, limit } from "./limits";
import type { RunView } from "./types";

/** Protects the shared Sarvam credits, since anyone with the link can use the app. */
async function checkLimits(sessionId: string) {
  const createdAt = { gte: new Date(Date.now() - DAY_MS) };
  const total = (where: object) => db().agentRun.aggregate({ where, _sum: { llmCalls: true } });
  const [mine, everyone] = await Promise.all([total({ sessionId, createdAt }), total({ createdAt })]);
  if ((mine._sum.llmCalls ?? 0) >= limit("SESSION_DAILY_LLM_CALLS", 60)) {
    throw new RunError(429, "You've reached today's limit. Come back tomorrow.");
  }
  if ((everyone._sum.llmCalls ?? 0) >= limit("GLOBAL_DAILY_LLM_CALLS", 800)) {
    throw new RunError(429, "The demo has reached today's limit. Try again tomorrow.");
  }
}

/** The small step saved for an ignored task, when its rule says to begin right away. */
async function smallStepToStart(runId: string): Promise<string | undefined> {
  const run = await db().agentRun.findUniqueOrThrow({
    where: { id: runId },
    include: { results: { where: { tool: "create_task", ok: true } } },
  });
  const reason = REASONS.find((r) => r === run.reason);
  if (!run.blockedTaskId || !reason || !("inMinutes" in RULES[reason].start)) return undefined;
  return (run.results[0]?.result as { id?: string } | undefined)?.id;
}

async function advance(runId: string, input: Parameters<ReturnType<typeof agentGraph>["invoke"]>[0]): Promise<RunView> {
  try {
    const state = await agentGraph().invoke(input, { configurable: { thread_id: runId } });
    const pause = (state as { __interrupt__?: { value: Pause }[] }).__interrupt__?.[0]?.value;
    const language = state.language ?? "en";
    const say = phrases(language);

    if (pause?.kind === "question") {
      await db().agentRun.update({ where: { id: runId }, data: { status: "needs_answer", language, reply: pause.question.text } });
      return { id: runId, status: "needs_answer", question: pause.question };
    }
    if (pause?.kind === "approval") {
      await db().agentRun.update({
        where: { id: runId },
        data: {
          status: "needs_approval",
          language,
          reply: `${pause.message ?? say.planReady} ${say.look}`,
          plan: JSON.parse(JSON.stringify(pause.plan)),
        },
      });
      const moment = needsMoment(pause.plan, Boolean(state.blockedTaskId));
      const plan = pause.plan.map(({ tool, args, title, due, repeat, deadline, payee, note }, i) => ({
        tool, title, due, deadline, note, repeat: repeat ?? null,
        payment: payee ? { upiId: payee.upiId, amount: Number(args.amount), note: typeof args.note === "string" ? args.note : null } : null,
        draft: tool === "draft_message" ? String(args.text) : null,
        status: typeof args.status === "string" ? args.status : null,
        newTitle: tool === "update_task" && typeof args.title === "string" ? args.title : null,
        treatAsk: state.blockedTaskId && tool === "create_task" ? say.treatAsk : null,
        afterAsk: i === moment ? say.afterAsk(title) : null,
      }));
      return { id: runId, status: "needs_approval", plan, message: pause.message, ask: say.look, example: state.example };
    }
    const reply = state.reply ?? say.done;
    // An approved plan keeps its items; a rejected one is emptied.
    const status = state.plan.length ? "done" : "rejected";
    await db().agentRun.update({ where: { id: runId }, data: { status, reply, language } });
    return { id: runId, status: "done", reply, startTaskId: await smallStepToStart(runId) };
  } catch (error) {
    const code = (error as { statusCode?: number }).statusCode;
    console.error("run failed", runId, code ?? "", (error as Error).message);
    await db().agentRun.update({
      where: { id: runId },
      data: { status: "failed", error: `${code ?? ""} ${(error as Error).message}`.trim().slice(0, 500) },
    });
    throw friendly(error);
  }
}

export async function startRun(sessionId: string, input: string): Promise<RunView> {
  await checkLimits(sessionId);
  const run = await db().agentRun.create({ data: { sessionId, input } });
  return advance(run.id, { runId: run.id, sessionId, language: detectLanguage(input), turns: [{ role: "user", content: input }] });
}

/** Reading a page is a paid call too, with its own daily limits. */
async function checkPhotoLimits(sessionId: string) {
  const where = { photo: true, createdAt: { gte: new Date(Date.now() - DAY_MS) } };
  const [mine, everyone] = await Promise.all([
    db().agentRun.count({ where: { ...where, sessionId } }),
    db().agentRun.count({ where }),
  ]);
  if (mine >= limit("SESSION_DAILY_PHOTOS", 15) || everyone >= limit("GLOBAL_DAILY_PHOTOS", 100)) {
    throw new RunError(429, "You've reached today's photo limit. You can still speak or type.");
  }
}

/** Starts a run from a photo of a page. The photo goes to Sarvam and is not stored here. */
export async function startPhotoRun(sessionId: string, photo: Blob): Promise<RunView> {
  await checkPhotoLimits(sessionId);
  const run = await db().agentRun.create({ data: { sessionId, input: "(photo)", photo: true } });
  let page;
  try {
    page = readPage(await extractFromPhoto(photo, PAGE_SCHEMA, run.id));
  } catch (error) {
    const { statusCode: code, message } = error as { statusCode?: number; message: string };
    console.error("photo failed", run.id, code ?? "", message);
    await db().agentRun.update({ where: { id: run.id }, data: { status: "failed", error: `${code ?? ""} ${message}`.trim().slice(0, 500) } });
    throw code && ![400, 413, 422].includes(code) ? friendly(error) : new RunError(502, "I couldn't read that photo. Try again, or type the task.");
  }
  return advance(run.id, { runId: run.id, sessionId, page });
}

/** Starts a run from the user's answer to "what's stopping you?". */
export async function startBlockerRun(sessionId: string, taskId: string, input: string): Promise<RunView> {
  const task = await db().task.findFirst({ where: { id: taskId, sessionId, status: "pending" } });
  if (!task || !["grey", "fresh"].includes(levelOf(task.remindAt, await sessionNow(sessionId)))) {
    throw new RunError(409, "That task isn't waiting for an answer.");
  }
  let example = false;
  try {
    await checkLimits(sessionId);
  } catch (error) {
    // The tour goes on with a ready answer. Any other task has to wait for the limit.
    const { tourTaskId } = await db().session.findUniqueOrThrow({ where: { id: sessionId }, select: { tourTaskId: true } });
    if (!(error instanceof RunError) || taskId !== tourTaskId) throw error;
    example = true;
  }
  const run = await db().agentRun.create({ data: { sessionId, input, blockedTaskId: taskId, ignoredAt: task.remindAt } });
  // The tappable answers are in English, so the task's own words say more about the user.
  const language = detectLanguage(QUICK_ANSWERS.includes(input) ? task.title : input);
  return advance(run.id, { runId: run.id, sessionId, blockedTaskId: taskId, language, example, turns: [{ role: "user", content: input }] });
}

export async function resumeRun(
  sessionId: string,
  runId: string,
  resume: { type: "answer"; text: string } | ({ type: "approval" } & Approval),
): Promise<RunView> {
  if (resume.type === "answer") await checkLimits(sessionId);
  // Claiming the run atomically means a double tap cannot create tasks twice.
  const claimed = await db().agentRun.updateMany({
    where: { id: runId, sessionId, status: resume.type === "answer" ? "needs_answer" : "needs_approval" },
    data: { status: "running" },
  });
  if (!claimed.count) throw new RunError(409, "That plan is no longer active.");
  return advance(runId, new Command({ resume: resume.type === "answer" ? resume.text : resume }));
}
