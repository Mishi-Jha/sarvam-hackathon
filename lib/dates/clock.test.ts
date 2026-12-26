import { expect, it } from "vitest";
import { resolveWhen } from "./resolve";
import type { When } from "./when";

const NOW = new Date("2026-12-26T10:00:00+05:30");
const due = (phrase: string, rest: Partial<When> = {}) => {
  const found = resolveWhen({ phrase, day: "tomorrow", ...rest }, NOW);
  return found.ok ? found.due.slice(11) : found.reason;
};

it.each([
  ["kal subah 7 baje", "07:00"], ["कल रात 8 बजे", "20:00"], ["tomorrow 9 pm", "21:00"], ["kal 6:30 am", "06:30"],
  ["kal shaam saadhe 6 baje", "18:30"], ["kal subah sawa 9 baje", "09:15"], ["kal subah paune 8 baje", "07:45"], ["kal dopahar paune 1 baje", "12:45"],
  ["kal subah 6:30", "06:30"], ["kal", ""], ["kal shaam", "18:00"], ["kal 5 baje se 6 baje", ""], ["kal 500 rupaye", ""],
])("reads the time the model left out of '%s'", (phrase, time) => expect(due(phrase)).toBe(time));

it("keeps what the model did hear", () => {
  expect(due("kal subah 7 baje", { hour: 7, part: "subah" })).toBe("07:00");
  expect(due("kal subah 7 baje", { hour: 7 })).toBe("07:00");
});
