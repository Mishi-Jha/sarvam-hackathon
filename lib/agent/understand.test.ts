import { describe, expect, it, vi } from "vitest";
import type { AssistantReply } from "@/lib/sarvam/chat";
import { understand } from "./understand";

const NOW = new Date("2026-12-26T10:00:00+05:30");

const turns = [{ role: "user" as const, content: "x" }];

const calling = (name: string, args: unknown): AssistantReply => ({
  content: null,
  toolCalls: [{ id: "1", type: "function", function: { name, arguments: JSON.stringify(args) } }],
});
const good = calling("create_task", {
  title: "Mummy ko call",
  when: { phrase: "kal subah", day: "kal", direction: "future", part: "subah" },
});
const bad = calling("create_task", { titel: "Mummy ko call" });

describe("understand", () => {
  it("resolves the date in code", async () => {
    const result = await understand({ turns, now: NOW, chat: async () => good });
    expect(result.calls[0].due).toEqual({ ok: true, due: "2026-12-27T09:00" });
    expect(result.retried).toBe(false);
  });

  it("takes an unclear kal as tomorrow when listing what is still to do", async () => {
    const list = (status: string) => async () => calling("list_tasks", { status, when: { phrase: "kal", day: "kal", direction: "unclear" } });
    expect((await understand({ turns, now: NOW, chat: list("pending") })).calls[0].due).toEqual({ ok: true, due: "2026-12-27" });
    expect((await understand({ turns, now: NOW, chat: list("done") })).calls[0].due).toMatchObject({ ok: false });
  });

  it("saves a pattern it can't repeat without asking for a day", async () => {
    const result = await understand({ turns, now: NOW, chat: async () => calling("create_task", { title: "x", repeats: "other", when: { phrase: "har do din", day: "other" } }) });
    expect(result.calls[0].due).toBeNull();
  });

  it("mentions repeating only when the user might mean it", async () => {
    const sent = async (content: string) => {
      const chat = vi.fn().mockResolvedValue(good);
      await understand({ turns: [{ role: "user", content }], now: NOW, chat });
      return JSON.stringify(chat.mock.calls[0]);
    };
    expect(await sent("roz subah paani peena hai")).toContain("repeat_on");
    expect(await sent("kal bank jana hai")).not.toMatch(/repeat/i);
  });

  it("retries once with the validation error", async () => {
    const chat = vi.fn().mockResolvedValueOnce(bad).mockResolvedValueOnce(good);
    const result = await understand({ turns, now: NOW, chat });
    expect(chat).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(chat.mock.calls[1][0])).toContain("Invalid:");
    expect(result).toMatchObject({ retried: true, failed: false });
  });

  it("asks the user after a second failure", async () => {
    const chat = vi.fn().mockResolvedValue(bad);
    const result = await understand({ turns, now: NOW, chat });
    expect(chat).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({ calls: [], failed: true });
    expect(result.reply).toBeTruthy();
  });

  it("rejects a UPI ID supplied by the model", async () => {
    const chat = vi.fn().mockResolvedValue(
      calling("prepare_upi", { contact: "Rahul", amount: 500, upi_id: "rahul@upi" }),
    );
    expect((await understand({ turns, now: NOW, chat })).failed).toBe(true);
  });
});
