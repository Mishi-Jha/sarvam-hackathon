import type { AssistantReply, ChatMessage, ChatTool, ToolCall } from "@/lib/sarvam/chat";
import { resolveWhen, type Resolved } from "@/lib/dates/resolve";
import { mayRepeat, resolveRepeat, type SaidRepeat } from "@/lib/dates/repeat";
import type { When } from "@/lib/dates/when";
import type { Language } from "@/lib/language/detect";
import { phrases } from "@/lib/language/phrases";
import { registry, toolDefinitions } from "@/lib/tools/registry";
import { systemPrompt } from "./prompt";

export type Chat = (messages: ChatMessage[], tools: ChatTool[]) => Promise<AssistantReply>;

export type PlannedCall = {
  tool: string;
  args: Record<string, unknown>;
  /** null when the user gave no time. */
  due: Resolved | null;
  /** How it repeats, such as "daily". */
  repeat?: string | null;
};

export type Understanding = {
  calls: PlannedCall[];
  /** Set when the model answered in text, or its tool calls stayed invalid. */
  reply: string | null;
  retried: boolean;
  /** True when both attempts failed validation, so the user must be asked. */
  failed: boolean;
};

type Checked = { ok: true; call: PlannedCall } | { ok: false; error: string };

function check(call: ToolCall, now: Date): Checked {
  const tool = registry.get(call.function.name);
  if (!tool || tool.internal) return { ok: false, error: `Unknown tool "${call.function.name}".` };

  let raw: unknown;
  try {
    raw = JSON.parse(call.function.arguments);
  } catch {
    return { ok: false, error: "Arguments are not valid JSON." };
  }
  const parsed = tool.schema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".") || "arguments"}: ${i.message}`);
    return { ok: false, error: issues.join("; ") };
  }
  const args = parsed.data as Record<string, unknown>;
  const repeating = resolveRepeat(args as SaidRepeat, now);
  if (repeating) return { ok: true, call: { tool: tool.name, args, ...repeating } };
  let when = args.when as When | undefined;
  // "Har do din" names no single day. The plan saves it once and says so, which beats asking which day.
  if (args.repeats === "other" && when && !resolveWhen(when, now).ok) when = undefined;
  // "Kal kya karna hai?" asks what is still to do, so an unclear kal can only be tomorrow.
  if (when && tool.name === "list_tasks" && args.status === "pending" && when.direction !== "past") when = { ...when, direction: "future" };
  const due = when ? resolveWhen(when, now, { allowPast: tool.allowPast }) : null;
  return { ok: true, call: { tool: tool.name, args, due } };
}

export type Turn = { role: "user" | "assistant"; content: string };
type Input = { turns: Turn[]; now: Date; chat: Chat; tasks?: string[]; contacts?: string[]; /** To answer in. */ language?: Language };

/** Conversation -> validated tool calls. Nothing is executed here. */
export async function understand({ turns, now, chat, tasks, contacts, language }: Input): Promise<Understanding> {
  const repeating = turns.some((t) => t.role === "user" && mayRepeat(t.content));
  const tools = toolDefinitions(repeating);
  const messages: ChatMessage[] = [
    { role: "system", content: systemPrompt(now, tasks, contacts, language, repeating) },
    ...turns,
  ];

  for (const retried of [false, true]) {
    const answer = await chat(messages, tools);
    const checked = answer.toolCalls.map((call) => check(call, now));

    if (checked.every((c) => c.ok)) {
      return { calls: checked.map((c) => c.call), reply: answer.content?.trim() || null, retried, failed: false };
    }
    messages.push(
      { role: "assistant", content: answer.content ?? undefined, tool_calls: answer.toolCalls },
      ...answer.toolCalls.map((call, i): ChatMessage => {
        const result = checked[i];
        return {
          role: "tool",
          tool_call_id: call.id,
          content: result.ok
            ? "Valid, but not run yet. Send this call again together with the corrected ones."
            : `Invalid: ${result.error} Fix it and send all the calls again.`,
        };
      }),
    );
  }
  return { calls: [], reply: phrases(language ?? "en").fallback, retried: true, failed: true };
}
