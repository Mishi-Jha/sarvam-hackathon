import { describe, expect, it } from "vitest";
import { resolveWhen } from "./resolve";
import { whenSchema, type When } from "./when";

// Saturday 26 Dec 2026, 10:00 IST
const NOW = "2026-12-26T10:00:00+05:30";

function due(when: Omit<When, "phrase">, now = NOW, allowPast = false) {
  const parsed = whenSchema.parse({ phrase: when.day === "today" ? "aaj" : "x", ...when });
  const result = resolveWhen(parsed, new Date(now), { allowPast });
  return result.ok ? result.due : result.reason;
}

describe("kal and parso", () => {
  it.each([
    [{ day: "kal", direction: "future" }, "2026-12-27"],
    [{ day: "kal", direction: "future", part: "subah" }, "2026-12-27T09:00"],
    [{ day: "parso", direction: "future", part: "shaam" }, "2026-12-28T18:00"],
    [{ day: "kal", direction: "unclear" }, "kal_parso_direction"],
    [{ day: "parso" }, "kal_parso_direction"],
    [{ day: "kal", direction: "past" }, "in_past"],
  ] as const)("%j -> %s", (when, expected) => expect(due(when)).toBe(expected));

  it("allows the past when listing", () => {
    expect(due({ day: "parso", direction: "past" }, NOW, true)).toBe("2026-12-24");
  });
});

describe("clock times", () => {
  it.each([
    [{ day: "today", hour: 9 }, "2026-12-26T21:00"],
    [{ day: "today", hour: 5 }, "2026-12-26T17:00"],
    [{ day: "today", hour: 9, part: "subah" }, "in_past"],
    [{ day: "none", hour: 7, part: "subah" }, "2026-12-27T07:00"],
    [{ day: "none", hour: 7, minute: 30, part: "shaam" }, "2026-12-26T19:30"],
    [{ day: "today", hour: 12, part: "raat" }, "2026-12-27T00:00"],
    [{ day: "today", hour: 11, part: "raat" }, "2026-12-26T23:00"],
    [{ day: "today", hour: 12, part: "dopahar" }, "2026-12-26T12:00"],
    [{ day: "tomorrow", hour: 5, meridiem: "am" }, "2026-12-27T05:00"],
    [{ day: "tomorrow", hour: 17 }, "2026-12-27T17:00"],
    [{ day: "in_minutes", minutes: 120 }, "2026-12-26T12:00"],
  ] as const)("%j -> %s", (when, expected) => expect(due(when)).toBe(expected));
});

it("ignores a 'today' the user never said", () => {
  const when: When = { phrase: "सुबह 7 बजे", day: "today", part: "subah", hour: 7 };
  expect(resolveWhen(when, new Date(NOW))).toEqual({ ok: true, due: "2026-12-27T07:00" });
});

describe("calendar days", () => {
  it.each([
    [{ day: "in_days", days: 7 }, "2027-01-02"],
    [{ day: "monday" }, "2026-12-28"],
    [{ day: "saturday" }, "2027-01-02"],
    [{ day: "friday", next_week: true }, "2027-01-01"],
    [{ day: "month_day", day_of_month: 5 }, "2027-01-05"],
    [{ day: "month_day", day_of_month: 31 }, "2026-12-31"],
    [{ day: "month_day", day_of_month: 30, month: 2 }, "invalid_date"],
    [{ day: "month_end" }, "2026-12-31"],
    [{ day: "month_end", before: true }, "2026-12-31"],
    [{ day: "tomorrow", hour: 5, part: "shaam", unsure: true }, "unsure"],
    [{ day: "friday", before: true }, "2026-12-31"],
    [{ day: "today", hour: 5, before: true }, "2026-12-26T17:00"],
    [{ day: "other" }, "vague"],
  ] as const)("%j -> %s", (when, expected) => expect(due(when)).toBe(expected));

  it("uses the IST day, not the UTC day", () => {
    // 01:00 IST on the 27th is still the 26th in UTC.
    expect(due({ day: "tomorrow" }, "2026-12-26T19:30:00Z")).toBe("2026-12-28");
  });
});
