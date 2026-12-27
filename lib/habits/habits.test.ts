import { describe, expect, it } from "vitest";
import { treatLine } from "./habits";

describe("treatLine", () => {
  it("answers in the language of the task", () => {
    expect(treatLine({ title: "Work on the report for 5 minutes", reward: "A walk" })).toBe("You did it! Now take your treat: a walk.");
    expect(treatLine({ title: "report ka title likhna", reward: "Chai" })).toBe("Ho gaya! Ab apna treat lo: chai.");
    expect(treatLine({ title: "report लिखना", reward: "समोसा" })).toBe("हो गया! अब अपना treat लो: समोसा।");
  });
  it("keeps the user's own words as they are", () =>
    expect(treatLine({ title: "Read one page", reward: "IPL highlights" })).toContain("IPL highlights"));
});
