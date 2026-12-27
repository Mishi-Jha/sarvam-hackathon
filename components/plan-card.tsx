"use client";

import { useState } from "react";
import { formatDue, formatTime } from "@/lib/dates/format";
import { describeRepeat } from "@/lib/dates/repeat";
import { reminderFor } from "@/lib/dates/reminder";
import { momentsFor, REWARDS } from "@/lib/habits/habits";
import type { PlanItemView } from "@/lib/runs/types";
import { formatRupees } from "@/lib/upi/upi";
import { HabitPick } from "./habit-pick";
import { CheckIcon } from "./icons";

type Edit = { index: number; include: boolean; title?: string; due?: string | null; text?: string; repeat?: boolean; reward?: string; after?: string };
export type PlanDecision = { approved: false } | { approved: true; edits: Edit[] };
type Props = { plan: PlanItemView[]; now: number; busy: boolean; onDecide: (decision: PlanDecision) => void };
type Draft = { include: boolean; title: string; text: string; date: string; time: string; repeat: boolean; reward: string; after: string };

const dueOf = (d: Draft) => (d.date ? (d.time ? `${d.date}T${d.time}` : d.date) : null);

/** One line saying what will happen, including when the reminder comes. */
function summary(item: PlanItemView, due: string | null, now: number, afterMessage: boolean, repeats: boolean): string {
  if (item.tool === "list_tasks") return "Show your list";
  if (item.draft) return "";
  if (item.payment) return item.payment.note ? `Note: ${item.payment.note}` : "";
  const remindAt = reminderFor(due, item.deadline, new Date(now));
  if (item.tool === "set_reminder") return remindAt ? `${afterMessage ? "I'll check in" : "Reminder"}: ${formatDue(remindAt, now)}` : "";
  if (item.tool === "create_task") {
    if (!due) return "No date, so no reminder";
    const start = repeats ? `${describeRepeat(item.repeat)}, from ${formatDue(due, now).replace(/^To/, "to")}` : formatDue(due, now);
    if (!remindAt || remindAt === due) return start;
    const sameDay = remindAt.startsWith(due);
    return `${start}, reminder ${sameDay ? formatTime(remindAt) : formatDue(remindAt, now)}`;
  }
  return [
    item.status === "done" && "Mark as done",
    item.status === "cancelled" && "Cancel this task",
    item.status === "pending" && "Move back to your list",
    item.newTitle && `Rename to: ${item.newTitle}`,
    due && `Move to ${formatDue(due, now)}`,
  ].filter(Boolean).join(", ");
}

export function PlanCard({ plan, now, busy, onDecide }: Props) {
  const [editing, setEditing] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>(() =>
    plan.map((item) => ({
      include: true,
      title: item.title,
      text: item.draft ?? "",
      date: item.due?.slice(0, 10) ?? "",
      time: item.due?.slice(11) ?? "",
      repeat: item.repeat !== null,
      reward: "",
      after: "",
    })),
  );
  const change = (index: number, patch: Partial<Draft>) =>
    setDrafts((all) => all.map((d, i) => (i === index ? { ...d, ...patch } : d)));

  const sending = plan.some((item, i) => item.draft !== null && drafts[i].include);
  const chosen = drafts.filter((d) => d.include);
  const invalid = !chosen.length || drafts.some((d, i) => d.include && (!d.title.trim() || (plan[i].draft && !d.text.trim())));

  function approve() {
    onDecide({
      approved: true,
      edits: drafts.map((d, index) => ({
        index,
        include: d.include,
        ...(plan[index].tool === "create_task" && d.include ? { title: d.title.trim(), due: dueOf(d), ...(plan[index].repeat ? { repeat: d.repeat } : {}), ...(d.reward.trim() ? { reward: d.reward.trim() } : {}) } : {}),
        ...(d.after.trim() && d.include ? { after: d.after.trim() } : {}),
        ...(plan[index].draft && d.include ? { text: d.text.trim() } : {}),
      })),
    });
  }

  return (
    <div>
      <ul className="card px-3 shadow-hard">
        {plan.map((item, i) => {
          const draft = drafts[i];
          const canEdit = (item.tool === "create_task" || item.draft !== null) && draft.include;
          return (
            <li key={i} className="flex items-start gap-1 border-ink py-1.5 not-first:border-t-2">
              <button
                role="checkbox"
                aria-checked={draft.include}
                aria-label={`Include ${draft.title}`}
                disabled={busy}
                onClick={() => change(i, { include: !draft.include })}
                className="-ml-1.5 grid size-12 shrink-0 place-items-center disabled:opacity-40"
              >
                <span className={`grid size-7 place-items-center rounded-lg border-2 ${draft.include ? "border-ink bg-mint" : "border-ink bg-white"}`}>
                  {draft.include && <CheckIcon className="size-4" />}
                </span>
              </button>
              <div className={`min-w-0 flex-1 py-2 ${draft.include ? "" : "opacity-50"}`}>
                {item.draft !== null ? (
                  <>
                    <p className="font-semibold leading-snug [overflow-wrap:anywhere]">Send this to {item.title} now</p>
                    {editing === i && canEdit ? (
                      <textarea value={draft.text} maxLength={1000} rows={5} onChange={(e) => change(i, { text: e.target.value })} aria-label={`Message to ${item.title}`} className="field mt-2 w-full bg-white py-2" />
                    ) : (
                      <p className="mt-1 whitespace-pre-line bubble rounded-tr-none bg-lilac">{draft.text}</p>
                    )}
                  </>
                ) : editing === i && canEdit ? (
                  <div className="flex flex-col gap-2">
                    <textarea value={draft.title} maxLength={200} rows={2} onChange={(e) => change(i, { title: e.target.value.replace(/\n/g, " ") })} aria-label="Task name" className="field w-full resize-none bg-white py-2 font-semibold [field-sizing:content] leading-snug" />
                    <div className="flex flex-wrap gap-2">
                      <input type="date" value={draft.date} onChange={(e) => change(i, { date: e.target.value })} aria-label="Date" className="field grow basis-36 bg-white" />
                      <input type="time" value={draft.time} disabled={!draft.date} onChange={(e) => change(i, { time: e.target.value })} aria-label="Time" className="field grow basis-32 bg-white disabled:opacity-50" />
                    </div>
                    {item.repeat && (
                      <label className="flex min-h-12 items-center gap-3 font-semibold">
                        <input type="checkbox" checked={draft.repeat && draft.date !== ""} disabled={!draft.date} onChange={(e) => change(i, { repeat: e.target.checked })} className="size-6 accent-ink" />
                        {describeRepeat(item.repeat)}
                      </label>
                    )}
                  </div>
                ) : (
                  <>
                    <p className="font-semibold leading-snug [overflow-wrap:anywhere]">{item.payment ? `${formatRupees(item.payment.amount)} to ${item.title}` : draft.title}</p>
                    {item.payment && <p className="font-semibold [overflow-wrap:anywhere]">UPI ID: {item.payment.upiId}</p>}
                    <p className="text-sm text-muted [overflow-wrap:anywhere]">{summary(item, item.tool === "create_task" ? dueOf(draft) : item.due, now, sending, draft.repeat)}</p>
                  </>
                )}
                {item.note && <p className="mt-1 text-sm text-danger">{item.note}</p>}
              </div>
              {canEdit && (
                <button onClick={() => setEditing(editing === i ? null : i)} disabled={busy} className="btn btn-quiet btn-small shrink-0 text-ink">
                  {editing === i ? "Done" : "Edit"}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {plan.map((item, i) => item.treatAsk && drafts[i].include && (
        <HabitPick key={`treat ${i}`} question={item.treatAsk} options={REWARDS} value={drafts[i].reward} busy={busy} onPick={(reward) => change(i, { reward })} />
      ))}
      {plan.map((item, i) => item.afterAsk && drafts[i].include && (
        <HabitPick key={`after ${i}`} question={item.afterAsk} options={momentsFor(reminderFor(item.tool === "create_task" ? dueOf(drafts[i]) : item.due, item.deadline, new Date(now)))} value={drafts[i].after} busy={busy} onPick={(after) => change(i, { after })} />
      ))}
      {plan.some((item) => item.payment) && <p className="mt-3 text-sm text-muted">Check the UPI ID. No money moves until you confirm in your UPI app.</p>}
      {plan.some((item) => item.draft !== null) && <p className="mt-3 text-sm text-muted">Change anything you like. Nothing is sent until you send it yourself.</p>}
      {/* Stays in reach when the questions make the plan long. */}
      <div className="sticky -bottom-3 -mx-5 mt-2 flex gap-2 bg-white px-5 py-3">
        <button onClick={approve} disabled={busy || invalid} className="btn btn-main min-h-13 flex-1">
          {sending ? "Yes, I'll send it" : "Yes, do it"}
        </button>
        <button onClick={() => onDecide({ approved: false })} disabled={busy} className="btn min-h-13">
          Not now
        </button>
      </div>
    </div>
  );
}
