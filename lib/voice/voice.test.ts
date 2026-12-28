import { existsSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, expect, it, vi } from "vitest";
import { itsTimeFor } from "@/lib/escalation/rules";
import { TOUR_TASK } from "@/lib/tour/sample";
import { FIXED_LINES, savedPath } from "./saved";
import { say } from "./service";

const { voiceCall, speak } = vi.hoisted(() => ({ voiceCall: { count: vi.fn(), create: vi.fn() }, speak: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: () => ({ voiceCall }) }));
vi.mock("@/lib/sarvam/speech", () => ({ speak, transcribe: vi.fn(), VOICE_LANGUAGES: ["en", "hi"] }));

beforeEach(() => {
  vi.clearAllMocks();
  voiceCall.count.mockResolvedValue(0);
  speak.mockResolvedValue(Buffer.from("mp3"));
});

it("has a recording of every fixed line. If this fails, run npm run voice:save", () => {
  const missing = FIXED_LINES.filter((line) => (["en", "hi"] as const).some((voice) => !existsSync(join("public", savedPath(line, voice)))));
  expect(missing).toEqual([]);
});

it("plays fixed lines from their recording, even when the voice limit is reached", async () => {
  voiceCall.count.mockResolvedValue(1_000_000);
  const response = await say("me", itsTimeFor(TOUR_TASK), "en");
  expect(response.status).toBe(307);
  expect(response.headers.get("Location")).toBe(savedPath({ text: itsTimeFor(TOUR_TASK), written: "en" }, "en"));
  expect(speak).not.toHaveBeenCalled();
  expect(voiceCall.create).not.toHaveBeenCalled();
});

it("counts and limits everything else", async () => {
  expect((await say("me", itsTimeFor("Call the bank"), "en")).status).toBe(200);
  expect(voiceCall.create).toHaveBeenCalledOnce();
  voiceCall.count.mockResolvedValue(1_000_000);
  await expect(say("me", itsTimeFor("Call the bank"), "en")).rejects.toMatchObject({ status: 429 });
  expect(speak).toHaveBeenCalledOnce();
});
