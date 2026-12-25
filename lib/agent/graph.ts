import "server-only";
import { Annotation, END, interrupt, START, StateGraph } from "@langchain/langgraph";
import { PostgresSaver } from "@langchain/langgraph-checkpoint-postgres";
import { sessionNow } from "@/lib/clock";
import { formatDue } from "@/lib/dates/format";
import { reminderFor } from "@/lib/dates/reminder";
import { db } from "@/lib/db";
import { chatWithTools } from "@/lib/sarvam/chat";
import { registry } from "@/lib/tools/registry";
import { buildPlan, type PlanItem, type Question } from "./plan";
import { understand, type Turn } from "./understand";

export const CHECKPOINT_SCHEMA = "langgraph";
const MAX_USER_TURNS = 5;

const State = Annotation.Root({
  runId: Annotation<string>,
  sessionId: Annotation<string>,
  turns: Annotation<Turn[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
  plan: Annotation<PlanItem[]>({ reducer: (_, b) => b, default: () => [] }),
  question: Annotation<Question | null>({ reducer: (_, b) => b, default: () => null }),
  reply: Annotation<string | null>({ reducer: (_, b) => b, default: () => null }),
});
type S = typeof State.State;

export type Pause = { kind: "question"; question: Question } | { kind: "approval"; plan: PlanItem[] };
export type Edit = { index: number; include: boolean; title?: string; due?: string | null };
export type Approval = { approved: false } | { approved: true; edits: Edit[] };

async function understandNode(state: S): Promise<Partial<S>> {
  if (state.turns.filter((t) => t.role === "user").length > MAX_USER_TURNS) {
    return { reply: "We got a bit tangled. Tell me again in a new message." };
  }
  const tasks = await db().task.findMany({
    where: { sessionId: state.sessionId, status: "pending" },
    select: { id: true, title: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const result = await understand({
    turns: state.turns,
    now: await sessionNow(state.sessionId),
    tasks: tasks.map((t) => t.title),
    chat: async (messages, tools) => {
      // Counted before the call so failed attempts also use up the daily limit.
      await db().agentRun.update({ where: { id: state.runId }, data: { llmCalls: { increment: 1 } } });
      return chatWithTools(messages, tools);
    },
  });
  const { plan, question } = result.calls.length
    ? buildPlan(result.calls, tasks)
    : { plan: [], question: { text: result.reply ?? "Could you tell me a little more?", options: [] } };
  return { plan, question, turns: question ? [{ role: "assistant", content: question.text }] : [] };
}

function afterUnderstand(state: S) {
  if (state.reply) return END;
  if (state.question) return "clarify";
  return state.plan.some((i) => i.requiresApproval && i.available) ? "approve" : "act";
}

function clarifyNode(state: S): Partial<S> {
  const answer = interrupt<Pause, string>({ kind: "question", question: state.question! });
  return { question: null, turns: [{ role: "user", content: answer }] };
}

function approveNode(state: S): Partial<S> {
  const decision = interrupt<Pause, Approval>({ kind: "approval", plan: state.plan });
  if (!decision.approved) return { plan: [], reply: "Okay, nothing was changed." };

  const edits = new Map(decision.edits.map((e) => [e.index, e]));
  const plan = state.plan.flatMap((item, index) => {
    const edit = edits.get(index);
    if (edit && !edit.include) return [];
    // Only new tasks can be edited here. Other calls run exactly as they were shown.
    if (!edit || item.tool !== "create_task") return [item];
    const title = edit.title ?? item.title;
    return [{ ...item, title, due: edit.due === undefined ? item.due : edit.due, args: { ...item.args, title } }];
  });
  return { plan, reply: plan.length ? null : "Okay, nothing was changed." };
}

async function actNode(state: S): Promise<Partial<S>> {
  const done: string[] = [];
  const failed: string[] = [];
  let created = 0;
  const now = await sessionNow(state.sessionId);

  for (const item of state.plan) {
    if (!item.available) {
      failed.push(`"${item.title}": ${item.note}`);
      continue;
    }
    const remindAt = reminderFor(item.due, item.deadline, now);
    const call = { args: item.args, due: item.due, taskId: item.taskId, remindAt };
    const log = { runId: state.runId, tool: item.tool, args: JSON.parse(JSON.stringify(call)) };
    try {
      const result = await registry.get(item.tool)!.execute(call, { sessionId: state.sessionId });
      await db().toolResult.create({ data: { ...log, ok: true, result: JSON.parse(JSON.stringify(result)) } });
      if (item.tool === "create_task") created++;
      else if (item.tool === "list_tasks") done.push(describeList(result as { title: string }[]));
      else if (item.tool === "set_reminder") done.push(`Reminder for "${item.title}" set: ${formatDue(remindAt!, now.getTime())}.`);
      else done.push(item.args.status === "done" ? `"${item.title}" is done. Nice work!` : `"${item.title}" is updated.`);
    } catch (error) {
      await db().toolResult.create({ data: { ...log, ok: false, error: (error as Error).message } });
      failed.push(`"${item.title}" didn't work.`);
    }
  }
  if (created) done.unshift(`${created} ${created === 1 ? "task" : "tasks"} saved.`);
  return { reply: [...done, ...failed].join("\n") };
}

function describeList(tasks: { title: string }[]) {
  return tasks.length
    ? `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}:\n${tasks.map((t) => `• ${t.title}`).join("\n")}`
    : "Nothing on your list for that.";
}

function build() {
  const checkpointer = PostgresSaver.fromConnString(process.env.DATABASE_URL!, { schema: CHECKPOINT_SCHEMA });
  return new StateGraph(State)
    .addNode("understand", understandNode)
    .addNode("clarify", clarifyNode)
    .addNode("approve", approveNode)
    .addNode("act", actNode)
    .addEdge(START, "understand")
    .addConditionalEdges("understand", afterUnderstand, ["clarify", "approve", "act", END])
    .addEdge("clarify", "understand")
    .addConditionalEdges("approve", (s: S) => (s.reply ? END : "act"), ["act", END])
    .addEdge("act", END)
    .compile({ checkpointer });
}

let graph: ReturnType<typeof build> | undefined;
export const agentGraph = () => (graph ??= build());
