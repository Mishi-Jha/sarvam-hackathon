import { describe, expect, it } from "vitest";
import { describeRepeat, mayRepeat, nextAfter, parseRepeat, resolveRepeat, type SaidRepeat } from "./repeat";

// A Saturday, 10 am in India.
const NOW = new Date("2026-12-26T10:00:00+05:30");
const said = (s: SaidRepeat, now = NOW) => {
  const found = resolveRepeat(s, now);
  return found && [found.repeat, found.due.ok ? found.due.due : found.due.reason];
};
const next = (rule: string, due: string, now = NOW) => nextAfter(parseRepeat(rule)!, due, now);

describe("resolveRepeat", () => {
  it.each<[string, SaidRepeat, string[]]>([
    ["roz subah, already past 9", { repeats: "daily", when: { phrase: "roz subah", day: "none", part: "subah" } }, ["daily", "2026-12-27T09:00"]],
    ["roz raat 9 baje", { repeats: "daily", when: { phrase: "roz raat 9 baje", day: "none", part: "raat", hour: 9 } }, ["daily", "2026-12-26T21:00"]],
    ["the model forgot the hour", { repeats: "daily", when: { phrase: "subah 7 baje", day: "none" } }, ["daily", "2026-12-27T07:00"]],
    ["roz, no time", { repeats: "daily" }, ["daily", "2026-12-26"]],
    ["roz with a vague day", { repeats: "daily", when: { phrase: "roz", day: "other" } }, ["daily", "2026-12-26"]],
    ["kal se roz 7 baje", { repeats: "daily", when: { phrase: "kal se 7 baje subah", day: "kal", part: "subah", hour: 7 } }, ["daily", "2026-12-27T07:00"]],
    ["har Monday", { repeats: "weekly", when: { phrase: "har Monday", day: "monday" } }, ["weekly:monday", "2026-12-28"]],
    ["har Mon aur Thu shaam ko", { repeats: "weekly", repeat_on: ["thursday", "monday"], when: { phrase: "shaam ko", day: "monday", part: "shaam" } }, ["weekly:monday,thursday", "2026-12-28T18:00"]],
    ["har Saturday 5 pm, today", { repeats: "weekly", repeat_on: ["saturday"], when: { phrase: "5 pm", day: "none", hour: 17 } }, ["weekly:saturday", "2026-12-26T17:00"]],
    ["har mahine 5 tareekh", { repeats: "monthly", when: { phrase: "5 tareekh", day: "month_day", day_of_month: 5 } }, ["monthly:5", "2027-01-05"]],
    ["har mahine ke end mein", { repeats: "monthly", when: { phrase: "end", day: "month_end" } }, ["monthly:31", "2026-12-31"]],
    ["weekly without a day asks", { repeats: "weekly" }, ["", "vague"]],
    ["har mahine asks", { repeats: "monthly" }, ["", "vague"]],
    ["shayad asks", { repeats: "daily", when: { phrase: "shayad 5 baje", day: "none", hour: 5, unsure: true } }, ["", "unsure"]],
  ])("%s", (_, input, expected) => expect(said(input)).toEqual(expected));
  it("leaves other patterns alone", () => expect(said({ repeats: "other" })).toBeNull());
});

describe("nextAfter", () => {
  it("moves on by one, also when it was finished early", () => {
    expect(next("daily", "2026-12-26T09:00")).toBe("2026-12-27T09:00");
    expect(next("daily", "2026-12-27T09:00")).toBe("2026-12-28T09:00");
    expect(next("daily", "2026-12-26")).toBe("2026-12-27");
  });
  it("skips missed days", () => {
    expect(next("daily", "2026-12-20T09:00")).toBe("2026-12-27T09:00");
    expect(next("daily", "2026-12-20T21:00")).toBe("2026-12-26T21:00");
    expect(next("weekly:monday,friday", "2026-12-25T18:00")).toBe("2026-12-28T18:00");
  });
  it("uses the last day in short months", () => {
    expect(next("monthly:31", "2027-01-31", new Date("2027-01-31T10:00:00+05:30"))).toBe("2027-02-28");
    expect(next("monthly:31", "2027-02-28", new Date("2027-02-28T10:00:00+05:30"))).toBe("2027-03-31");
  });
});

it("describes the rule", () =>
  expect(["daily", "weekly:monday,wednesday", "weekly:monday,tuesday,wednesday,thursday,friday", "weekly:saturday,sunday", "monthly:22", "monthly:13", "monthly:31", null, "nonsense"].map(describeRepeat)).toEqual([
    "Every day", "Every Mon, Wed", "Every weekday", "Every weekend", "Every month on the 22nd", "Every month on the 13th", "Last day of every month", null, null,
  ]));

it("notices when something may be regular", () => {
  for (const text of ["roz subah", "रोज़ सुबह दवाई", "रोज़ रात", "हर सोमवार gym", "har Monday", "every day at 9", "weekdays ko", "Daily walk"]) expect([text, mayRepeat(text)]).toEqual([text, true]);
  for (const text of ["कल क्या करना है", "kl subh uthke pehle bank jana h", "sharma sir ko call", "घर के लिए groceries", "Call everyone"]) expect([text, mayRepeat(text)]).toEqual([text, false]);
});
