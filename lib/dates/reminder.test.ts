import { expect, it } from "vitest";
import { isDeadline, reminderFor } from "./reminder";

const NOW = new Date("2026-12-26T10:00:00+05:30");

it.each([
  [null, false, null],
  ["2026-12-27", false, "2026-12-27T09:00"],
  ["2026-12-31", true, "2026-12-31T18:00"],
  ["2026-12-27T20:00", true, "2026-12-27T20:00"],
  ["2026-12-26", false, "2026-12-26T18:00"],
])("%s, deadline %s -> %s", (due, deadline, expected) => {
  expect(reminderFor(due, deadline, NOW)).toBe(expected);
});

it("still reminds when it is late at night", () => {
  expect(reminderFor("2026-12-26", false, new Date("2026-12-26T21:30:00+05:30"))).toBe("2026-12-26T22:00");
});

it("recognises deadlines in either script", () => {
  expect(["Friday tak", "Friday से पहले", "month end tak"].every(isDeadline)).toBe(true);
  expect(["kal subah", "Friday को"].some(isDeadline)).toBe(false);
});
