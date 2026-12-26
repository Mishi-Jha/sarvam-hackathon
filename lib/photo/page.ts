import { z } from "zod";

const text = (description: string) => ({ type: "string", description });
const whole = (description: string) => ({ type: "integer", description });

/**
 * What Sarvam Vision fills in for each page. Dates come back as the numbers printed on the page, and
 * the app works out the day itself. There is no field for a UPI ID or a payee, so a page can't start a payment.
 */
export const PAGE_SCHEMA = {
  type: "object",
  properties: {
    document_name: text("What this page is and who it is from, in 2 to 6 English words, such as 'Exam notice, City College'"),
    tasks: {
      type: "array",
      description:
        "Everything the reader of this page still has to do: submit, pay, return, attend, register, prepare. One row per action. Not holidays, issue dates, billing periods, penalties or instructions to the office. Empty if the reader has nothing to do",
      items: {
        type: "object",
        properties: {
          action: text("Short English action starting with a verb and naming the thing, without the date: 'Submit exam form', 'Pay electricity bill'"),
          amount: { type: "number", description: "Rupees to pay for this action before any late fee, digits only. Null if there is nothing to pay" },
          date_text: text("The deadline or date of this action exactly as printed, such as '5th January', '02-01-2027' or 'Monday'. Null if none is printed"),
          day: whole("Day of the month in date_text, 1 to 31. Dates are printed day first. Null if not printed"),
          month: whole("Month in date_text, 1 to 12. Null if not printed"),
          year: whole("Four-digit year in date_text. Null if not printed"),
          weekday: text("Weekday in date_text in lower-case English, such as 'monday'. Null if not printed"),
          hour: whole("Hour of the time in 24-hour form, 0 to 23. 4:00 pm is 16. Null if no time is printed"),
          minute: whole("Minutes of the time, 0 to 59. Null if no time is printed"),
        },
      },
    },
  },
};

const clean = (max: number) => z.string().transform((s) => s.replace(/\s+/g, " ").trim().slice(0, max));
/** A value that doesn't fit is treated as not printed, so one bad number can't lose the whole task. */
const number = (min: number, max: number) => z.number().int().min(min).max(max).nullish().catch(null);

const rowSchema = z.object({
  action: clean(170).pipe(z.string().min(1)),
  amount: z.number().positive().max(10_000_000).nullish().catch(null),
  date_text: clean(60).nullish().catch(null),
  day: number(1, 31),
  month: number(1, 12),
  year: number(2000, 2100),
  weekday: clean(20).nullish().catch(null),
  hour: number(0, 23),
  minute: number(0, 59),
});
export type PageTask = z.infer<typeof rowSchema>;
export type Page = { name: string | null; tasks: PageTask[] };

export const MAX_PAGE_TASKS = 15;

/** Checks what came back. Rows that make no sense are left out. */
export function readPage(result: unknown): Page {
  const page = z.object({ document_name: clean(80).nullish().catch(null), tasks: z.array(z.unknown()).nullish().catch(null) }).parse(result ?? {});
  const tasks = (page.tasks ?? []).flatMap((row) => {
    const parsed = rowSchema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
  return { name: page.document_name || null, tasks: tasks.slice(0, MAX_PAGE_TASKS) };
}
