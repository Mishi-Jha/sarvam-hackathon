"use client";

import { useState } from "react";
import { formatDue } from "@/lib/dates/format";
import type { PlanItemView } from "@/lib/runs/types";

type Edit = { index: number; include: boolean; title?: string; due?: string | null };
export type PlanDecision = { approved: false } | { approved: true; edits: Edit[] };
type Props = { plan: PlanItemView[]; busy: boolean; onDecide: (decision: PlanDecision) => void };
type Draft = { include: boolean; title: string; date: string; time: string };

function summary(item: PlanItemView): string {
  if (item.tool === "list_tasks") return "List dikhana";
  const parts = [
    item.status === "done" && "Ho gaya mark karna",
    item.status === "cancelled" && "Cancel karna",
    item.status === "pending" && "Wapas list mein lana",
    item.newTitle && `Naya naam: ${item.newTitle}`,
    item.due && `Nayi date: ${formatDue(item.due)}`,
  ];
  return parts.filter(Boolean).join(" · ");
}

export function PlanCard({ plan, busy, onDecide }: Props) {
  const [drafts, setDrafts] = useState<Draft[]>(() =>
    plan.map((item) => ({
      include: item.available,
      title: item.title,
      date: item.due?.slice(0, 10) ?? "",
      time: item.due?.slice(11) ?? "",
    })),
  );
  const change = (index: number, patch: Partial<Draft>) =>
    setDrafts((all) => all.map((d, i) => (i === index ? { ...d, ...patch } : d)));

  const chosen = drafts.filter((d) => d.include);
  const invalid = !chosen.length || chosen.some((d) => !d.title.trim());

  function approve() {
    onDecide({
      approved: true,
      edits: drafts.map((d, index) => ({
        index,
        include: d.include,
        ...(plan[index].tool === "create_task" && d.include
          ? { title: d.title.trim(), due: d.date ? (d.time ? `${d.date}T${d.time}` : d.date) : null }
          : {}),
      })),
    });
  }

  return (
    <div className="rounded-2xl border-2 border-aubergine bg-white p-4">
      <h2 className="text-lg font-bold">Yeh plan theek hai?</h2>
      <ul className="mt-2 divide-y divide-line">
        {plan.map((item, i) => {
          const draft = drafts[i];
          const editable = item.tool === "create_task";
          return (
            <li key={i} className="flex gap-3 py-3">
              <input
                type="checkbox"
                checked={draft.include}
                disabled={!item.available || busy}
                onChange={(e) => change(i, { include: e.target.checked })}
                aria-label={`${draft.title} ko plan mein rakho`}
                className="mt-2.5 size-6 shrink-0 accent-aubergine"
              />
              <div className={`min-w-0 flex-1 ${draft.include ? "" : "opacity-50"}`}>
                {editable ? (
                  <>
                    <input
                      value={draft.title}
                      maxLength={200}
                      disabled={!draft.include || busy}
                      onChange={(e) => change(i, { title: e.target.value })}
                      aria-label="Kaam ka naam"
                      className="min-h-11 w-full rounded-lg border border-line px-3 font-semibold"
                    />
                    <div className="mt-2 flex gap-2">
                      <input
                        type="date"
                        value={draft.date}
                        disabled={!draft.include || busy}
                        onChange={(e) => change(i, { date: e.target.value })}
                        aria-label="Date"
                        className="min-h-11 min-w-0 flex-[3] rounded-lg border border-line px-2"
                      />
                      <input
                        type="time"
                        value={draft.time}
                        disabled={!draft.include || !draft.date || busy}
                        onChange={(e) => change(i, { time: e.target.value })}
                        aria-label="Time"
                        className="min-h-11 min-w-0 flex-[2] rounded-lg border border-line px-2 disabled:opacity-50"
                      />
                    </div>
                  </>
                ) : (
                  <div className="py-2">
                    <p className="font-semibold [overflow-wrap:anywhere]">{item.title}</p>
                    <p className="text-sm text-muted">{summary(item)}</p>
                  </div>
                )}
                {item.note && <p className="mt-1 text-sm text-danger">{item.note}</p>}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-2 flex gap-2">
        <button
          onClick={approve}
          disabled={busy || invalid}
          className="min-h-12 flex-1 rounded-xl bg-marigold font-bold disabled:opacity-40"
        >
          Haan, karo
        </button>
        <button
          onClick={() => onDecide({ approved: false })}
          disabled={busy}
          className="min-h-12 rounded-xl px-4 font-semibold underline disabled:opacity-40"
        >
          Rehne do
        </button>
      </div>
    </div>
  );
}
