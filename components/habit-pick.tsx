"use client";

import { useState } from "react";
import { MAX_HABIT } from "@/lib/habits/habits";

type Props = { question: string; options: string[]; value: string; busy: boolean; onPick: (value: string) => void };

/** One of Ishita's optional questions about a plan: tap an answer, or type your own. Tapping it again takes it back. */
export function HabitPick({ question, options, value, busy, onPick }: Props) {
  const [own, setOwn] = useState(false);
  const chip = (on: boolean) => `btn btn-small ${on ? "bg-sun" : ""}`;
  return (
    <fieldset disabled={busy} className="mt-4 min-w-0">
      <legend className="font-bold [overflow-wrap:anywhere]">{question}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => {
          const on = !own && value === option;
          return (
            <button key={option} type="button" aria-pressed={on} onClick={() => { setOwn(false); onPick(on ? "" : option); }} className={chip(on)}>
              {option}
            </button>
          );
        })}
        <button type="button" aria-pressed={own} onClick={() => { setOwn(!own); onPick(""); }} className={chip(own)}>
          My own
        </button>
      </div>
      {own && (
        <input autoFocus value={value} maxLength={MAX_HABIT} onChange={(e) => onPick(e.target.value)} aria-label={question} placeholder="Type it here" className="field mt-2 w-full scroll-mb-28" />
      )}
    </fieldset>
  );
}
