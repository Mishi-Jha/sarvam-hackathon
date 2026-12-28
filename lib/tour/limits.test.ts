import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { TourBar } from "@/components/tour-bar";
import { startBlockerRun, resumeRun } from "@/lib/runs/service";
import { EXAMPLE_NOTICE, sampleAnswer, VOICE_NOTICE } from "./sample";

// The real graph and services, with a small fake database, a used-up daily limit and no model.
const { chat, execute, data } = vi.hoisted(() => ({ chat: vi.fn(), execute: vi.fn(), data: { calls: 0 } }));
const NOW = new Date("2026-12-28T05:30:00Z");
const task = { id: "tour", title: "Submit my assignment to Sharma sir", remindAt: new Date(NOW.getTime() - 60 * 60_000) };

vi.mock("@/lib/clock", () => ({ sessionNow: async () => NOW }));
vi.mock("@/lib/sarvam/chat", () => ({ chatWithTools: chat }));
vi.mock("@/lib/tools/registry", () => ({ registry: { get: () => ({ execute }) } }));
vi.mock("@langchain/langgraph-checkpoint-postgres", async () => {
  const { MemorySaver } = await import("@langchain/langgraph");
  return { PostgresSaver: class extends MemorySaver { constructor() { super(); } } };
});
vi.mock("@/lib/db", () => ({
  pool: () => null,
  db: () => ({
    session: { findUniqueOrThrow: async () => ({ tourTaskId: "tour" }) },
    task: { findFirst: async ({ where }: { where: { id: string } }) => ({ ...task, id: where.id }), findMany: async () => [] },
    agentRun: {
      aggregate: async () => ({ _sum: { llmCalls: data.calls } }),
      create: async () => ({ id: crypto.randomUUID() }),
      findMany: async () => [],
      update: async () => ({}),
      updateMany: async () => ({ count: 1 }),
      findUniqueOrThrow: async () => ({ blockedTaskId: "tour", reason: "scared", results: [] }),
    },
    toolResult: { create: async () => ({}) },
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  data.calls = 1_000_000;
  execute.mockResolvedValue({});
});

it("goes on with a ready answer when the daily limit is reached, up to the approved message", async () => {
  const run = await startBlockerRun("me", "tour", "darr lag raha hai, sir gussa ho jayenge");
  expect(run).toMatchObject({ status: "needs_approval", example: true, message: sampleAnswer("hinglish").message });
  expect(run.status === "needs_approval" && run.plan.map((i) => i.tool)).toEqual(["draft_message", "set_reminder"]);
  expect(await resumeRun("me", run.id, { type: "approval", approved: true, edits: [] })).toMatchObject({ status: "done" });
  expect(execute).toHaveBeenCalledTimes(2);
  expect(chat).not.toHaveBeenCalled();
});

it("keeps the limit for every other task", async () => {
  await expect(startBlockerRun("me", "mine", "darr lag raha hai")).rejects.toMatchObject({ status: 429 });
});

it("asks the model when there is room", async () => {
  data.calls = 0;
  const { message, ...answer } = sampleAnswer("en");
  chat.mockResolvedValue({ content: null, toolCalls: [{ function: { name: "report_blocker", arguments: JSON.stringify({ ...answer, message: `Live. ${message}` }) } }] });
  expect(await startBlockerRun("me", "tour", "darr lag raha hai")).toMatchObject({ example: false, message: `Live. ${message}` });
  expect(chat).toHaveBeenCalledOnce();
});

it("tells the user about each limit, and only when it is reached", () => {
  const bar = (answering: "plan" | "example", voiceLimited: boolean) =>
    renderToStaticMarkup(createElement(TourBar, { step: "stuck", answering, voiceLimited, busy: false, onNext: () => {}, onEnd: () => {} })).replaceAll("&#x27;", "'");
  expect(bar("example", true)).toContain(EXAMPLE_NOTICE);
  expect(bar("example", true)).toContain(VOICE_NOTICE);
  expect(bar("plan", false)).not.toMatch(/limit/);
});
