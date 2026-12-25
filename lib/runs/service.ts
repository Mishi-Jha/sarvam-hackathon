import "server-only";
import { Command } from "@langchain/langgraph";
import { db } from "@/lib/db";
import { agentGraph, type Approval, type Pause } from "@/lib/agent/graph";
import type { RunView } from "./types";

export class RunError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

const DAY_MS = 24 * 60 * 60_000;
const limit = (name: string, fallback: number) => Number(process.env[name]) || fallback;

/** Protects the shared Sarvam credits, since anyone with the link can use the app. */
async function checkLimits(sessionId: string) {
  const createdAt = { gte: new Date(Date.now() - DAY_MS) };
  const total = (where: object) => db().agentRun.aggregate({ where, _sum: { llmCalls: true } });
  const [mine, everyone] = await Promise.all([total({ sessionId, createdAt }), total({ createdAt })]);
  if ((mine._sum.llmCalls ?? 0) >= limit("SESSION_DAILY_LLM_CALLS", 60)) {
    throw new RunError(429, "Aaj ki limit poori ho gayi. Kal phir aana.");
  }
  if ((everyone._sum.llmCalls ?? 0) >= limit("GLOBAL_DAILY_LLM_CALLS", 800)) {
    throw new RunError(429, "Demo ki aaj ki limit poori ho gayi. Kal phir try karo.");
  }
}

function friendly(error: unknown): RunError {
  const status = (error as { statusCode?: number }).statusCode;
  if (status === 429 || status === 503) return new RunError(503, "Sarvam abhi busy hai. Thodi der mein phir try karo.");
  if (status === 402 || status === 403) return new RunError(502, "Sarvam se connect nahi ho paya. API key ya credits check karo.");
  return new RunError(502, "Kuch gadbad ho gayi. Phir se try karo.");
}

async function advance(runId: string, input: Parameters<ReturnType<typeof agentGraph>["invoke"]>[0]): Promise<RunView> {
  try {
    const state = await agentGraph().invoke(input, { configurable: { thread_id: runId } });
    const pause = (state as { __interrupt__?: { value: Pause }[] }).__interrupt__?.[0]?.value;

    if (pause?.kind === "question") {
      await db().agentRun.update({ where: { id: runId }, data: { status: "needs_answer" } });
      return { id: runId, status: "needs_answer", question: pause.question };
    }
    if (pause?.kind === "approval") {
      await db().agentRun.update({
        where: { id: runId },
        data: { status: "needs_approval", plan: JSON.parse(JSON.stringify(pause.plan)) },
      });
      const plan = pause.plan.map(({ tool, args, title, due, available, note }) => ({
        tool, title, due, available, note,
        status: typeof args.status === "string" ? args.status : null,
        newTitle: tool === "update_task" && typeof args.title === "string" ? args.title : null,
      }));
      return { id: runId, status: "needs_approval", plan };
    }
    const reply = state.reply ?? "Ho gaya.";
    // An approved plan keeps its items; a rejected one is emptied.
    const status = state.plan.length ? "done" : "rejected";
    await db().agentRun.update({ where: { id: runId }, data: { status, reply } });
    return { id: runId, status: "done", reply };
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
  return advance(run.id, { runId: run.id, sessionId, turns: [{ role: "user", content: input }] });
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
  if (!claimed.count) throw new RunError(409, "Yeh plan ab active nahi hai.");
  return advance(runId, new Command({ resume: resume.type === "answer" ? resume.text : resume }));
}
