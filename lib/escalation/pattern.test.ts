import { describe, expect, it } from "vitest";
import { findPattern } from "./pattern";

describe("findPattern", () => {
  it("waits for the third time", () => expect(findPattern("boring", [18, 18], [])).toBeNull());
  it("moves away from the time that keeps failing", () => {
    expect(findPattern("boring", [18, 18, 19], [])).toEqual({
      count: 3, time: "08:00", message: "That's the 3rd time you've said it's boring. Evening reminders aren't working, so let's try the morning.",
    });
    expect(findPattern("no_time", [9, 9, 9, 18], [])).toMatchObject({ count: 4, time: "18:00" });
  });
  it("prefers the time the user finishes things", () =>
    expect(findPattern("boring", [9, 9, 9], [21, 22, 21])).toMatchObject({ time: "21:00", message: expect.stringContaining("at night") }));
  it("does not suggest the failing time, even if things get finished then", () =>
    expect(findPattern("boring", [18, 18, 18], [18, 18, 19])?.time).toBe("08:00"));
  it("says nothing without a clear pattern", () => expect(findPattern("boring", [9, 14, 18], [9, 14, 18])).toBeNull());
  it("only applies where another time could help", () => expect(findPattern("scared", [9, 9, 9], [])).toBeNull());
});
