import { z } from "zod";

export const WEEKDAYS = [
  "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
] as const;

/**
 * What the user said about time, as the model heard it. The model never does
 * date arithmetic: resolveWhen() turns this into a real IST date.
 */
export const whenSchema = z.strictObject({
  phrase: z.string().min(1).describe("The user's exact time words, e.g. 'parso shaam ko'"),
  day: z
    .enum(["none", "today", "tomorrow", "yesterday", "kal", "parso", "in_days", ...WEEKDAYS, "month_day", "month_end", "in_minutes", "other"])
    .describe(
      "Use 'kal' / 'parso' (also कल / परसों) whenever the user says those words, never tomorrow/yesterday. " +
        "For a weekday use its English name: somvar = monday, itvaar = sunday. 'month_end' = end of this month. 'none' = only a clock time or part of day was said. 'other' = vague or unsupported, e.g. 'jaldi', 'baad mein', 'jab time mile', 'next month'.",
    ),
  direction: z
    .enum(["future", "past", "unclear"])
    .optional()
    .describe(
      "Required for kal/parso. future: 'karna hai', 'karunga'. past: 'kiya tha', 'ho gaya'. " +
        "unclear: the sentence fits both, e.g. 'kal bill bharna tha' or a bare 'kal wala kaam'.",
    ),
  days: z.number().int().min(0).max(366).optional().describe("For in_days: '3 din baad' = 3, 'ek hafte baad' = 7"),
  minutes: z.number().int().min(1).max(10080).optional().describe("For in_minutes: 'aadhe ghante mein' = 30, 'do ghante baad' = 120"),
  next_week: z.boolean().optional().describe("For a weekday: true only if they said 'agle' / 'next' about that same day"),
  day_of_month: z.number().int().min(1).max(31).optional().describe("For month_day: '5 tareekh' = 5"),
  month: z.number().int().min(1).max(12).optional().describe("For month_day, only if a month was said"),
  unsure: z
    .boolean()
    .optional()
    .describe("true only if the user doubts the time themselves: 'shayad 5 baje', '5 baje ke aas paas', 'maybe Friday'"),
  before: z
    .boolean()
    .optional()
    .describe("true only for strictly before a day: 'Friday se pehle' (से पहले). Not for 'Friday tak' or 'by Friday', which include that day"),
  part: z
    .enum(["subah", "dopahar", "shaam", "raat"])
    .optional()
    .describe("Part of day if said: morning = subah, afternoon = dopahar, evening = shaam, night = raat"),
  hour: z
    .number().int().min(0).max(23).optional()
    .describe("Hour exactly as spoken: '7 baje' = 7. Convert only an explicit PM or 24h time: '5 pm' = 17"),
  minute: z.number().int().min(0).max(59).optional().describe("sawa 9 = 9:15, saadhe 7 = 7:30, paune 8 = 7:45, dedh = 1:30, dhai = 2:30"),
  meridiem: z.enum(["am", "pm"]).optional().describe("Only if the user literally said AM or PM"),
});

export type When = z.infer<typeof whenSchema>;
