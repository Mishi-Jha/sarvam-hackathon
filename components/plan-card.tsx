"use client";

import { useState } from "react";
import { formatDue, formatTime } from "@/lib/dates/format";
import { reminderFor } from "@/lib/dates/reminder";
import type { PlanItemView } from "@/lib/runs/types";
import { formatRupees } from "@/lib/upi/upi";
import { CheckIcon } from "./icons";

type Edit = { index: number; include: boolean; title?: string; due?: string | null; text?: string };
export type PlanDecision = { approved: false } | { approved: true; edits: Edit[] };
type Props = { plan: PlanItemView[]; message: string | null; now: number; busy: boolean; onDecide: (decision: PlanDecision) => void };
type Draft = { include: boolean; title: string; text: string; date: string; time: string };

const dueOf = (d: Draft) => (d.date ? (d.time ? `${d.date}T${d.time}` : d.date) : null);

/** One line saying what will happen, including when the reminder comes. */
function summary(item: PlanItemView, due: string | null, now: number): string {
  if (item.tool === "list_tasks") return "Show your list";
  if (item.draft) return "";
  if (item.payment) return item.payment.note ? `Note: ${item.payment.note}` : "";
  const remindAt = reminderFor(due, item.deadline, new Date(now));
  if (item.tool === "set_reminder") return remindAt ? `Reminder: ${formatDue(remindAt, now)}` : "";
  if (item.tool === "create_task") {
    if (!due) return "No date, so no reminder";
    if (!remindAt || remindAt === due) return formatDue(due, now);
    const sameDay = remindAt.startsWith(due);
    return `${formatDue(due, now)}, reminder ${sameDay ? formatTime(remindAt) : formatDue(remindAt, now)}`;
  }
  return [
    item.status === "done" && "Mark as done",
    item.status === "cancelled" && "Cancel this task",
    item.status === "pending" && "Move back to your list",
    item.newTitle && `Rename to: ${item.newTitle}`,
    due && `Move to ${formatDue(due, now)}`,
  ].filter(Boolean).join(", ");
}

export function PlanCard({ plan, message, now, busy, onDecide }: Props) {
  const [editing, setEditing] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>(() =>
    plan.map((item) => ({
      include: true,
      title: item.title,
      text: item.draft ?? "",
      date: item.due?.slice(0, 10) ?? "",
      time: item.due?.slice(11) ?? "",
    })),
  );
  const change = (index: number, patch: Partial<Draft>) =>
    setDrafts((all) => all.map((d, i) => (i === index ? { ...d, ...patch } : d)));

  const chosen = drafts.filter((d) => d.include);
  const invalid = !chosen.length || drafts.some((d, i) => d.include && (!d.title.trim() || (plan[i].draft && !d.text.trim())));

  function approve() {
    onDecide({
      approved: true,
      edits: drafts.map((d, index) => ({
        index,
        include: d.include,
        ...(plan[index].tool === "create_task" && d.include ? { title: d.title.trim(), due: dueOf(d) } : {}),
        ...(plan[index].draft && d.include ? { text: d.text.trim() } : {}),
      })),
    });
  }

  return (
    <div>
      {message && <p className="mb-2 text-lg [overflow-wrap:anywhere]">{message}</p>}
      <h2 className="font-display text-2xl font-bold">Does this look right?</h2>
      <ul className="mt-2">
        {plan.map((item, i) => {
          const draft = drafts[i];
          const canEdit = (item.tool === "create_task" || item.draft !== null) && draft.include;
          return (
            <li key={i} className="flex items-start gap-1 border-b border-line py-1.5 last:border-0">
              <button
                role="checkbox"
                aria-checked={draft.include}
                aria-label={`Include ${draft.title}`}
                disabled={busy}
                onClick={() => change(i, { include: !draft.include })}
                className="-ml-2.5 grid size-12 shrink-0 place-items-center disabled:opacity-40"
              >
                <span className={`grid size-7 place-items-center rounded-lg border-2 ${draft.include ? "border-ink bg-ink text-white" : "border-ink/40"}`}>
                  {draft.include && <CheckIcon className="size-4" />}
                </span>
              </button>
              <div className={`min-w-0 flex-1 py-2 ${draft.include ? "" : "opacity-50"}`}>
                {item.draft !== null ? (
                  <>
                    <p className="text-lg font-semibold leading-snug [overflow-wrap:anywhere]">Message to {item.title}</p>
                    {editing === i && canEdit ? (
                      <textarea value={draft.text} maxLength={1000} rows={5} onChange={(e) => change(i, { text: e.target.value })} aria-label={`Message to ${item.title}`} className="field mt-2 w-full py-2" />
                    ) : (
                      <p className="mt-1 whitespace-pre-line rounded-2xl rounded-tr-md bg-lilac px-4 py-3 [overflow-wrap:anywhere]">{draft.text}</p>
                    )}
                  </>
                ) : editing === i && canEdit ? (
                  <div className="flex flex-col gap-2">
                    <input value={draft.title} maxLength={200} onChange={(e) => change(i, { title: e.target.value })} aria-label="Task name" className="field w-full font-semibold" />
                    <div className="flex flex-wrap gap-2">
                      <input type="date" value={draft.date} onChange={(e) => change(i, { date: e.target.value })} aria-label="Date" className="field grow basis-36" />
                      <input type="time" value={draft.time} disabled={!draft.date} onChange={(e) => change(i, { time: e.target.value })} aria-label="Time" className="field grow basis-32 disabled:opacity-50" />
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{item.payment ? `${formatRupees(item.payment.amount)} to ${item.title}` : draft.title}</p>
                    {item.payment && <p className="font-semibold [overflow-wrap:anywhere]">UPI ID: {item.payment.upiId}</p>}
                    <p className="text-sm text-muted [overflow-wrap:anywhere]">{summary(item, item.tool === "create_task" ? dueOf(draft) : item.due, now)}</p>
                  </>
                )}
                {item.note && <p className="mt-1 text-sm text-danger">{item.note}</p>}
              </div>
              {canEdit && (
                <button onClick={() => setEditing(editing === i ? null : i)} disabled={busy} className="min-h-12 shrink-0 px-2 font-semibold underline underline-offset-4">
                  {editing === i ? "Done" : "Edit"}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {plan.some((item) => item.payment) && <p className="mt-3">Check the UPI ID. No money moves until you confirm in your UPI app.</p>}
      {plan.some((item) => item.draft !== null) && <p className="mt-3">Change anything you like. Nothing is sent until you send it yourself.</p>}
      <div className="mt-4 flex gap-2">
        <button onClick={approve} disabled={busy || invalid} className="min-h-14 flex-1 rounded-full bg-ink text-lg font-bold text-white disabled:opacity-40">
          Yes, do it
        </button>
        <button onClick={() => onDecide({ approved: false })} disabled={busy} className="min-h-14 rounded-full px-5 font-bold disabled:opacity-40">
          Not now
        </button>
      </div>
    </div>
  );
}
