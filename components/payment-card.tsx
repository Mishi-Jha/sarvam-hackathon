"use client";

import { useState } from "react";
import type { PaymentAction, PaymentView } from "@/lib/runs/types";
import { formatRupees } from "@/lib/upi/upi";

type Props = { payment: PaymentView; onAction: (action: PaymentAction) => void };

/**
 * An approved payment. It stays until the user says what happened, because the app cannot see
 * whether a UPI payment went through.
 */
export function PaymentCard({ payment, onAction }: Props) {
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  const opened = payment.status === "opened";

  async function copy() {
    try {
      await navigator.clipboard.writeText(payment.upiId);
      setCopied("yes");
      // Paying by hand is also a way of leaving the app to pay.
      if (!opened) onAction("opened");
    } catch {
      setCopied("failed");
    }
  }

  const main = "grid min-h-12 flex-1 place-items-center whitespace-nowrap rounded-full bg-ink px-5 font-bold text-white";
  const second = "min-h-12 flex-1 whitespace-nowrap rounded-full border-2 border-ink px-5 font-bold";
  return (
    <section className="rounded-3xl border-2 border-ink bg-white p-5">
      <p className="font-semibold">{opened ? "Did this payment go through?" : "Ready to pay"}</p>
      <h2 className="mt-0.5 font-display text-2xl font-bold leading-snug [overflow-wrap:anywhere]">
        {formatRupees(payment.amount)} to {payment.name}
      </h2>
      <p className="[overflow-wrap:anywhere]">{payment.upiId}</p>
      {payment.note && <p className="text-muted [overflow-wrap:anywhere]">Note: {payment.note}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        {opened ? (
          <>
            <button onClick={() => onAction("paid")} className={main}>Yes, it did</button>
            <button onClick={() => onAction("not_paid")} className={second}>No, it didn&apos;t</button>
          </>
        ) : (
          <>
            <a href={payment.link} onClick={() => onAction("opened")} className={main}>Open UPI app</a>
            <button onClick={() => onAction("cancelled")} className={second}>Cancel</button>
          </>
        )}
      </div>
      <p className="mt-4 text-sm">
        {opened
          ? "Check your UPI app first. If it's still pending, answer later. If the app didn't open or refused the link, pay with the UPI ID instead."
          : "You can also pay with the UPI ID in any UPI app."}
      </p>
      <button onClick={() => void copy()} className="min-h-12 font-bold underline underline-offset-4">
        {copied === "yes" ? "UPI ID copied" : "Copy UPI ID"}
      </button>
      {copied === "failed" && <p role="alert" className="text-sm font-semibold text-danger">Couldn&apos;t copy it. Press and hold the UPI ID above.</p>}
    </section>
  );
}
