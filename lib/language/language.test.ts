import { describe, expect, it } from "vitest";
import { detectLanguage, LANGUAGES } from "./detect";
import { phrases, sayDue } from "./phrases";

describe("detectLanguage", () => {
  it.each([
    ["darr lag raha hai", "hinglish"],
    ["Friday tak assignment submit karna hai", "hinglish"],
    ["Rahul ko 500 rupaye bhej do", "hinglish"],
    ["bahut boring hai yaar", "hinglish"],
    ["मुझे कल assignment submit करना है", "hi"],
    ["Call the bank tomorrow morning", "en"],
    ["I'm on par with the mat order, so do it at 5", "en"],
    ["", "en"],
  ])("%s is %s", (text, language) => expect(detectLanguage(text)).toBe(language));
});

describe("phrases", () => {
  it("keeps each language in its own script", () => {
    const all = (language: (typeof LANGUAGES)[number]) =>
      Object.values(phrases(language)).filter((p) => typeof p === "string").join(" ");
    expect(all("hinglish") + all("en")).not.toMatch(/[\u0900-\u097F]/);
    expect(all("hi")).toMatch(/[\u0900-\u097F]/);
  });
  it("says today and tomorrow in the user's language", () => {
    const now = Date.parse("2026-12-26T10:00:00+05:30");
    expect(sayDue("2026-12-27T09:00", now, "hinglish")).toBe("kal, 9:00 am");
    expect(sayDue("2026-12-26T21:00", now, "hi")).toBe("आज, 9:00 pm");
    expect(sayDue("2026-12-27T09:00", now, "en")).toBe("Tomorrow, 9:00 am");
  });
});
