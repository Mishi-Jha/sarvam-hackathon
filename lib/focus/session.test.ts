import { expect, it } from "vitest";
import { FOCUS_MS, focusPart, timeLeft } from "./session";

it.each([[0, "start"], [FOCUS_MS / 2 - 1, "start"], [FOCUS_MS / 2, "half"], [FOCUS_MS - 1, "half"], [FOCUS_MS, "end"], [FOCUS_MS * 3, "end"]] as const)(
  "%i ms is the %s", (ms, part) => expect(focusPart(ms)).toBe(part),
);
it.each([[0, "5:00"], [1, "5:00"], [1000, "4:59"], [FOCUS_MS - 1, "0:01"], [FOCUS_MS, "0:00"], [FOCUS_MS + 5000, "0:00"]])(
  "%i ms leaves %s", (ms, text) => expect(timeLeft(ms)).toBe(text),
);
