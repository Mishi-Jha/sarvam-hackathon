import "server-only";
import type { SarvamAI } from "sarvamai";
import { sarvam } from "./client";

// https://docs.sarvam.ai/api-reference/chat/chat-completions-v2
export const CHAT_MODEL = "sarvam-105b";

export type ChatMessage = SarvamAI.ChatCompletionRequestMessage;
export type ChatTool = SarvamAI.ChatCompletionTool;
export type ToolCall = SarvamAI.ChatCompletionMessageToolCall;
export type AssistantReply = { content: string | null; toolCalls: ToolCall[] };

/** One Sarvam 105B turn that may answer in text or call tools. */
export async function chatWithTools(
  messages: ChatMessage[],
  tools: ChatTool[],
): Promise<AssistantReply> {
  const ask = () => sarvam().chat.completionsV2({
    model: CHAT_MODEL,
    messages,
    tools,
    tool_choice: "auto",
    reasoning_effort: "low",
    temperature: 0.1,
    // Includes reasoning tokens, so leave room beyond the visible answer.
    max_tokens: 4096,
  });
  let response = await ask();
  // Rarely, reasoning runs on until the limit. A second attempt normally answers at once.
  if (response.choices[0]?.finish_reason === "length") response = await ask();
  const choice = response.choices[0];
  if (!choice) throw new Error("Sarvam returned no choices.");
  if (choice.finish_reason === "length") {
    throw new Error("Sarvam reply was cut off by max_tokens.");
  }
  return {
    content: choice.message.content ?? null,
    toolCalls: choice.message.tool_calls ?? [],
  };
}
