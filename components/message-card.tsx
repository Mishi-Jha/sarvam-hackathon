"use client";

import { useState } from "react";
import type { MessageAction, MessageView } from "@/lib/runs/types";

type Props = { message: MessageView; onAction: (action: MessageAction) => void };

/** An approved message. The user sends it from their own app, then says whether they did. */
export function MessageCard({ message, onAction }: Props) {
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  const opened = message.status === "opened";

  async function copy() {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied("yes");
      if (!opened) onAction("opened");
    } catch {
      setCopied("failed");
    }
  }
  async function share() {
    try {
      await navigator.share({ text: message.text });
      onAction("opened");
    } catch {
      // The user closed the share menu.
    }
  }

  const main = "grid min-h-12 flex-1 place-items-center whitespace-nowrap rounded-full bg-ink px-5 font-bold text-white";
  const second = "min-h-12 flex-1 whitespace-nowrap rounded-full border-2 border-ink px-5 font-bold";
  const link = "min-h-12 font-bold underline underline-offset-4";
  return (
    <section className="rounded-3xl border-2 border-ink bg-white p-5">
      <p className="text-muted [overflow-wrap:anywhere]">For: {message.task}</p>
      <h2 className="mt-0.5 font-display text-2xl font-bold leading-snug [overflow-wrap:anywhere]">
        {opened ? `Did you send it to ${message.to}?` : `Your message to ${message.to}`}
      </h2>
      <p className="mt-3 whitespace-pre-line rounded-2xl rounded-tr-md bg-lilac px-4 py-3 [overflow-wrap:anywhere]">{message.text}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {opened ? (
          <>
            <button onClick={() => onAction("finished")} className={main}>Sent, task done</button>
            <button onClick={() => onAction("sent")} className={second}>Sent, more to do</button>
            <button onClick={() => onAction("not_sent")} className={second}>Not yet</button>
          </>
        ) : (
          <a href={`https://wa.me/?text=${encodeURIComponent(message.text)}`} target="_blank" rel="noreferrer" onClick={() => onAction("opened")} className={main}>
            Open WhatsApp
          </a>
        )}
      </div>
      {!opened && (
        <div className="mt-2 flex flex-wrap gap-x-5">
          {"share" in navigator && <button onClick={() => void share()} className={link}>Other apps</button>}
          <button onClick={() => void copy()} className={link}>{copied === "yes" ? "Copied" : "Copy"}</button>
          <button onClick={() => onAction("cancelled")} className={link}>Throw away</button>
        </div>
      )}
      {copied === "failed" && <p role="alert" className="text-sm font-semibold text-danger">Couldn&apos;t copy it. Press and hold the message above.</p>}
    </section>
  );
}
