import { WEEKDAYS, type When } from "./when";

/** Used when the user names a part of the day but no hour. IST, 24h. */
export const PART_OF_DAY_HOUR = { subah: 9, dopahar: 14, shaam: 18, raat: 21 } as const;

export type AskReason = "kal_parso_direction" | "in_past" | "vague" | "unsure" | "invalid_date";

/** due is an IST wall-clock value: YYYY-MM-DD, or YYYY-MM-DDTHH:mm. */
export type Resolved = { ok: true; due: string } | { ok: false; reason: AskReason };

// India has no daylight saving, so IST is always UTC+5:30.
const IST_OFFSET_MS = 330 * 60_000;
const MINUTE_MS = 60_000;
const DAY_MS = 1440 * MINUTE_MS;

const ask = (reason: AskReason): Resolved => ({ ok: false, reason });

/** Day numbers count whole IST days since the epoch. */
const dayToIso = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10);

function dayNumber(year: number, month: number, date: number): number | null {
  const d = new Date(Date.UTC(year, month - 1, date));
  return d.getUTCMonth() === month - 1 ? d.getTime() / DAY_MS : null;
}

/** Returns the clock time, with nextDay for '12 baje raat' style times after midnight. */
function clock(when: When): { minutes: number; nextDay: boolean; guessed: boolean } | null {
  const { part, meridiem, minute = 0 } = when;
  let hour = when.hour;
  if (hour === undefined) {
    return part ? { minutes: PART_OF_DAY_HOUR[part] * 60, nextDay: false, guessed: false } : null;
  }

  let nextDay = false;
  let guessed = false;
  if (hour <= 12 && hour !== 0) {
    if (part === "raat") {
      // After-midnight hours belong to the night that started the day before.
      const late = hour === 12 || hour <= 4;
      nextDay = late;
      hour = late ? hour % 12 : hour + 12;
    } else if (meridiem) {
      hour = (hour % 12) + (meridiem === "pm" ? 12 : 0);
    } else if (part === "shaam") {
      hour = (hour % 12) + 12;
    } else if (part === "dopahar") {
      hour = hour >= 10 ? hour : hour + 12;
    } else if (!part) {
      // A bare hour: 8-11 is morning, 12-7 is afternoon or evening.
      guessed = true;
      hour = hour >= 8 && hour <= 11 ? hour : (hour % 12) + 12;
    }
  }
  return { minutes: hour * 60 + minute, nextDay, guessed };
}

function targetDay(when: When, today: number, year: number, month: number): number | Resolved {
  const wanted = WEEKDAYS.findIndex((name) => name === when.day);
  if (wanted >= 0) {
    // 1970-01-01 was a Thursday, so +3 makes Monday 0.
    const current = (today + 3) % 7;
    if (when.next_week) return today - current + 7 + wanted;
    return today + ((wanted - current + 7) % 7 || 7);
  }

  switch (when.day) {
    case "none":
    case "today":
      return today;
    case "tomorrow":
      return today + 1;
    case "yesterday":
      return today - 1;
    case "kal":
    case "parso": {
      if (!when.direction || when.direction === "unclear") return ask("kal_parso_direction");
      const distance = when.day === "kal" ? 1 : 2;
      return today + (when.direction === "future" ? distance : -distance);
    }
    case "in_days":
      return when.days === undefined ? ask("vague") : today + when.days;
    case "month_day": {
      if (!when.day_of_month) return ask("vague");
      if (when.month) {
        const thisYear = dayNumber(year, when.month, when.day_of_month);
        if (thisYear !== null && thisYear >= today) return thisYear;
        return dayNumber(year + 1, when.month, when.day_of_month) ?? ask("invalid_date");
      }
      const thisMonth = dayNumber(year, month, when.day_of_month);
      if (thisMonth !== null && thisMonth >= today) return thisMonth;
      const [y, m] = month === 12 ? [year + 1, 1] : [year, month + 1];
      return dayNumber(y, m, when.day_of_month) ?? ask("invalid_date");
    }
    case "month_end": {
      const [y, m] = month === 12 ? [year + 1, 1] : [year, month + 1];
      return dayNumber(y, m, 1)! - 1;
    }
    default:
      return ask("vague");
  }
}

const PART_WORDS: [NonNullable<When["part"]>, RegExp][] = [
  ["subah", /\b(subah|subh|savere|morning)\b|सुबह|सवेरे/i],
  ["dopahar", /\b(dopahar|afternoon)\b|दोपहर/i],
  ["shaam", /\b(shaam|sham|evening)\b|शाम/i],
  ["raat", /\b(raat|night|tonight)\b|रात/i],
];
const CLOCK = /(sawa|saadhe|sadhe|paune|सवा|साढ़े|साढ़े|पौने)?\s*\b(\d{1,2})(?:[:.](\d{2}))?\s*(?:(am|pm)\b|baje|bje|बजे|o'?clock)/gi;
/** "6:30" on its own, in the same groups as CLOCK. */
const BARE_CLOCK = /()\b(\d{1,2}):(\d{2})\b()/g;
const QUARTERS: [RegExp, number][] = [[/^(sawa|सवा)$/i, 15], [/^(saa?dhe|साढ़े|साढ़े)$/i, 30], [/^(paune|पौने)$/i, -15]];

/** The model sometimes copies "subah 7 baje" but leaves the hour out. Reads it from the user's words instead. */
export function withClock(when: When): When {
  const parts = PART_WORDS.filter(([, words]) => words.test(when.phrase));
  const part = when.part ?? (parts.length === 1 && !when.meridiem ? parts[0][0] : undefined);
  const spoken = [...when.phrase.matchAll(CLOCK)];
  const said = spoken.length ? spoken : [...when.phrase.matchAll(BARE_CLOCK)];
  // With two times in one phrase, only the user can say which one counts.
  if (when.day === "in_minutes" || when.hour !== undefined || said.length !== 1) return { ...when, part };
  const [, quarter, hour, minute, meridiem] = said[0];
  if (Number(hour) > 23 || Number(minute ?? 0) > 59) return { ...when, part };
  const shift = QUARTERS.find(([word]) => word.test(quarter ?? ""))?.[1] ?? Number(minute ?? 0);
  return {
    ...when,
    part,
    hour: shift < 0 ? (Number(hour) + 11) % 12 || 12 : Number(hour),
    minute: shift < 0 ? 60 + shift : shift,
    meridiem: (meridiem?.toLowerCase() as When["meridiem"]) || when.meridiem,
  };
}

const SAID_TODAY = /\b(aaj|aj|today|tonight|abhi)\b|आज|अभी/i;

export function resolveWhen(heard: When, now: Date, { allowPast = false } = {}): Resolved {
  const said = withClock(heard);
  // The model sometimes adds "today" to a bare "subah 7 baje". Trust the user's words instead.
  const when: When =
    said.day === "today" && !SAID_TODAY.test(said.phrase) && (said.part || said.hour !== undefined)
      ? { ...said, day: "none" }
      : said;
  const local = new Date(now.getTime() + IST_OFFSET_MS);

  if (when.unsure) return ask("unsure");

  if (when.day === "in_minutes") {
    if (when.minutes === undefined) return ask("vague");
    const at = new Date(local.getTime() + when.minutes * MINUTE_MS);
    return { ok: true, due: at.toISOString().slice(0, 16) };
  }

  const today = Math.floor(local.getTime() / DAY_MS);
  const nowMinutes = local.getUTCHours() * 60 + local.getUTCMinutes();
  const named = targetDay(when, today, local.getUTCFullYear(), local.getUTCMonth() + 1);
  if (typeof named !== "number") return named;
  // "Friday se pehle" means Thursday at the latest. "5 baje se pehle" keeps its day, and
  // "month khatam hone se pehle" still includes the last day.
  const target = when.before && when.day !== "none" && when.day !== "month_end" && when.hour === undefined ? named - 1 : named;

  const time = clock(when);
  if (!time) {
    if (when.day === "none") return ask("vague");
    if (target < today && !allowPast) return ask("in_past");
    return { ok: true, due: dayToIso(target) };
  }

  let day = target + (time.nextDay ? 1 : 0);
  let { minutes } = time;
  const passed = () => day < today || (day === today && minutes <= nowMinutes);

  if (!allowPast && passed()) {
    if (time.guessed && day === today && minutes < 720 && minutes + 720 > nowMinutes) {
      minutes += 720; // "aaj 9 baje" said at 10 am means 9 pm
    } else if (when.day === "none") {
      day += 1; // "subah 7 baje" said at night means tomorrow morning
    } else {
      return ask("in_past");
    }
  }

  const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mm = String(minutes % 60).padStart(2, "0");
  return { ok: true, due: `${dayToIso(day)}T${hh}:${mm}` };
}
