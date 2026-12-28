import "server-only";
import { Annotation, END, interrupt, START, StateGraph } from "@langchain/langgraph";
import { PostgresSaver } from "@langchain/langgraph-checkpoint-postgres";
import { sessionNow } from "@/lib/clock";
import { istNow } from "@/lib/dates/format";
import { reminderFor } from "@/lib/dates/reminder";
import { db, pool } from "@/lib/db";
import { diagnose } from "@/lib/escalation/diagnose";
import { findPattern } from "@/lib/escalation/pattern";
import { propose } from "@/lib/escalation/propose";
import { PATTERN, type Reason } from "@/lib/escalation/rules";
import { detectLanguage, type Language } from "@/lib/language/detect";
import { phrases, sayDue } from "@/lib/language/phrases";
import type { Page } from "@/lib/photo/page";
import { planFromPage } from "@/lib/photo/plan";
import { chatWithTools } from "@/lib/sarvam/chat";
import { formatRupees } from "@/lib/upi/upi";
import { registry } from "@/lib/tools/registry";
import { sampleAnswer } from "@/lib/tour/sample";
import { buildPlan, type PlanItem, type Question } from "./plan";
import { understand, type Turn } from "./understand";

export const CHECKPOINT_SCHEMA = "langgraph";
const MAX_USER_TURNS = 5;

const State = Annotation.Root({
  runId: Annotation<string>,
  sessionId: Annotation<string>,
  /** What Ishita answers in, from the user's own words. */
  language: Annotation<Language>({ reducer: (_, b) => b, default: () => "en" }),
  /** The ignored task, when this run is about what is stopping the user. */
  blockedTaskId: Annotation<string | null>({ reducer: (_, b) => b, default: () => null }),
  /** Use the tour's ready answer instead of the model, because the daily limit is reached. */
  example: Annotation<boolean>({ reducer: (_, b) => b, default: () => false }),
  /** What was read from a photo, when this run started from one. */
  page: Annotation<Page | null>({ reducer: (_, b) => b, default: () => null }),
  /** Said above the plan. */
  message: Annotation<string | null>({ reducer: (_, b) => b, default: () => null }),
  turns: Annotation<Turn[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
  plan: Annotation<PlanItem[]>({ reducer: (_, b) => b, default: () => [] }),
  question: Annotation<Question | null>({ reducer: (_, b) => b, default: () => null }),
  reply: Annotation<string | null>({ reducer: (_, b) => b, default: () => null }),
});
type S = typeof State.State;

export type Pause = { kind: "question"; question: Question } | { kind: "approval"; plan: PlanItem[]; message: string | null };
export type Edit = { index: number; include: boolean; title?: string; due?: string | null; text?: string; /** false turns repeating off. */ repeat?: boolean; reward?: string; after?: string };
export type Approval = { approved: false } | { approved: true; edits: Edit[] };

const tangled = (state: S) => state.turns.filter((t) => t.role === "user").length > MAX_USER_TURNS;
const asking = (question: Question): Turn[] => [{ role: "assistant", content: question.text }];

/** Counted before each model call, so failed attempts also use up the daily limit. */
const countCall = (state: S) =>
  db().agentRun.update({ where: { id: state.runId }, data: { llmCalls: { increment: 1 } } });

async function understandNode(state: S): Promise<Partial<S>> {
  if (tangled(state)) return { reply: phrases(state.language).tangled };
  const tasks = await db().task.findMany({
    where: { sessionId: state.sessionId, status: "pending" },
    select: { id: true, title: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const contacts = await db().contact.findMany({
    where: { sessionId: state.sessionId },
    select: { id: true, name: true, upiId: true },
  });
  const result = await understand({
    turns: state.turns,
    language: state.language,
    now: await sessionNow(state.sessionId),
    tasks: tasks.map((t) => t.title),
    // Names only. The model never sees a UPI ID.
    contacts: contacts.map((c) => c.name),
    chat: async (messages, tools) => {
      await countCall(state);
      return chatWithTools(messages, tools);
    },
  });
  const { plan, question } = result.calls.length
    ? buildPlan(result.calls, tasks, contacts, state.language)
    : { plan: [], question: { text: result.reply ?? phrases(state.language).tellMore, options: [] } };
  return { plan, question, turns: question ? asking(question) : [] };
}

/** Looks back at this user's own answers and finished tasks. The current run is already saved, so it counts too. */
async function lookForPattern(sessionId: string, reason: Reason, now: Date, language: Language) {
  const since = new Date(now.getTime() - PATTERN.days * 24 * 60 * 60_000);
  const [ignored, finished] = await Promise.all([
    db().agentRun.findMany({ where: { sessionId, reason, ignoredAt: { gte: since } }, select: { ignoredAt: true } }),
    db().task.findMany({ where: { sessionId, status: "done", doneAt: { gte: since } }, select: { doneAt: true } }),
  ]);
  const hour = (date: Date) => Number(istNow(date.getTime()).slice(11, 13));
  return findPattern(reason, ignored.map((r) => hour(r.ignoredAt!)), finished.map((t) => hour(t.doneAt!)), language);
}

/** Works out why an ignored task is stuck, then applies the rule for that reason. */
async function diagnoseNode(state: S): Promise<Partial<S>> {
  if (tangled(state)) return { reply: phrases(state.language).tangled };
  const task = await db().task.findFirst({
    where: { id: state.blockedTaskId!, sessionId: state.sessionId, status: "pending" },
    select: { id: true, title: true },
  });
  if (!task) return { reply: phrases(state.language).notOpen };

  const result = state.example ? sampleAnswer(state.language) : await diagnose(task.title, state.turns, async (...request) => {
    await countCall(state);
    return chatWithTools(...request);
  }, state.language);
  if (!result) {
    const question = { text: phrases(state.language).whyAgain, options: [] };
    return { question, turns: asking(question) };
  }
  await db().agentRun.update({ where: { id: state.runId }, data: { reason: result.reason } });
  const now = await sessionNow(state.sessionId);
  const pattern = result.action === "keep" && !result.when ? await lookForPattern(state.sessionId, result.reason, now, state.language) : null;
  const alreadyAsked = state.turns.some((t) => t.role === "assistant");
  const { plan, question } = propose(result, task, now, alreadyAsked, pattern?.time, state.language);
  return { plan, question, message: pattern ? `${result.message} ${pattern.message}` : result.message, turns: question ? asking(question) : [] };
}

/** Plans the tasks on a photographed page. The text on it is only ever data: it can add tasks and nothing else. */
async function readPageNode(state: S): Promise<Partial<S>> {
  const page = state.page!;
  const plan = planFromPage(page, await sessionNow(state.sessionId));
  if (plan.length) return { plan, message: page.name ? `From your photo: ${page.name}.` : "From your photo." };
  return {
    reply: page.name
      ? `I read "${page.name}", but found nothing for you to do on it.`
      : "I couldn't read that photo. Try again with more light and the whole page in view.",
  };
}

const start = (state: S) => (state.page ? "readPage" : firstStep(state));
const firstStep = (state: S) => (state.blockedTaskId ? "diagnose" : "understand");

function afterUnderstand(state: S) {
  if (state.reply) return END;
  if (state.question) return "clarify";
  return state.plan.some((i) => i.requiresApproval) ? "approve" : "act";
}

function clarifyNode(state: S): Partial<S> {
  const answer = interrupt<Pause, string>({ kind: "question", question: state.question! });
  // A tapped button is always English, so only an answer in Hindi or Hinglish changes the language.
  const spoken = detectLanguage(answer);
  return { question: null, turns: [{ role: "user", content: answer }], ...(spoken === "en" ? {} : { language: spoken }) };
}

function approveNode(state: S): Partial<S> {
  const decision = interrupt<Pause, Approval>({ kind: "approval", plan: state.plan, message: state.message });
  if (!decision.approved) return { plan: [], reply: phrases(state.language).unchanged };

  const edits = new Map(decision.edits.map((e) => [e.index, e]));
  const plan = state.plan.flatMap((item, index) => {
    const edit = edits.get(index);
    if (edit && !edit.include) return [];
    if (edit?.text && item.tool === "draft_message") return [{ ...item, args: { ...item.args, text: edit.text } }];
    if (edit?.after && item.tool === "set_reminder") return [{ ...item, after: edit.after }];
    // Only new tasks and messages can be edited here. Other calls run exactly as they were shown.
    if (!edit || item.tool !== "create_task") return [item];
    const title = edit.title ?? item.title;
    const due = edit.due === undefined ? item.due : edit.due;
    return [{ ...item, title, due, repeat: due && edit.repeat !== false ? item.repeat : null, reward: edit.reward, after: edit.after, args: { ...item.args, title } }];
  });
  return { plan, reply: plan.length ? null : phrases(state.language).unchanged };
}

async function actNode(state: S): Promise<Partial<S>> {
  const done: string[] = [];
  const plans: string[] = [];
  const failed: string[] = [];
  let created = 0;
  const say = phrases(state.language);
  const now = await sessionNow(state.sessionId);

  for (const item of state.plan) {
    const remindAt = reminderFor(item.due, item.deadline, now);
    const call = { args: item.args, due: item.due, taskId: item.taskId, remindAt, payee: item.payee, repeat: item.repeat ?? null, reward: item.reward ?? null, after: item.after ?? null };
    const log = { runId: state.runId, tool: item.tool, args: JSON.parse(JSON.stringify(call)) };
    try {
      const result = await registry.get(item.tool)!.execute(call, { sessionId: state.sessionId, runId: state.runId });
      await db().toolResult.create({ data: { ...log, ok: true, result: JSON.parse(JSON.stringify(result)) } });
      if (item.tool === "create_task") created++;
      else if (item.tool === "list_tasks") done.push(describeList(result as { title: string }[], state.language));
      else if (item.tool === "set_reminder") done.push(say.reminder(item.title, sayDue(remindAt!, now.getTime(), state.language)));
      else if (item.tool === "prepare_upi") done.push(say.payment(formatRupees(Number(item.args.amount)), item.title));
      else if (item.tool === "draft_message") done.push(say.message(item.title));
      else if (item.args.status === "done") {
        const { reward } = result as { reward: string | null };
        done.push(say.finished(item.title), ...(reward ? [say.takeTreat(reward)] : []));
      } else done.push(say.updated(item.title));
      if (item.after) plans.push(say.ifThen(item.after, item.title));
    } catch (error) {
      await db().toolResult.create({ data: { ...log, ok: false, error: (error as Error).message } });
      failed.push(say.failed(item.title));
    }
  }
  if (created) done.unshift(say.saved(created));
  return { reply: [...done, ...plans, ...failed].join("\n") };
}

function describeList(tasks: { title: string }[], language: Language) {
  const say = phrases(language);
  return tasks.length
    ? `${say.list(tasks.length)}\n${tasks.map((t) => `• ${t.title}`).join("\n")}`
    : say.emptyList;
}

function build() {
  const checkpointer = new PostgresSaver(pool(), undefined, { schema: CHECKPOINT_SCHEMA });
  return new StateGraph(State)
    .addNode("understand", understandNode)
    .addNode("readPage", readPageNode)
    .addNode("diagnose", diagnoseNode)
    .addNode("clarify", clarifyNode)
    .addNode("approve", approveNode)
    .addNode("act", actNode)
    .addConditionalEdges(START, start, ["readPage", "understand", "diagnose"])
    .addConditionalEdges("readPage", (s: S) => (s.reply ? END : "approve"), ["approve", END])
    .addConditionalEdges("diagnose", afterUnderstand, ["clarify", "approve", "act", END])
    .addConditionalEdges("understand", afterUnderstand, ["clarify", "approve", "act", END])
    .addConditionalEdges("clarify", firstStep, ["understand", "diagnose"])
    .addConditionalEdges("approve", (s: S) => (s.reply ? END : "act"), ["act", END])
    .addEdge("act", END)
    .compile({ checkpointer });
}

let graph: ReturnType<typeof build> | undefined;
export const agentGraph = () => (graph ??= build());
