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

  const main = "btn btn-main flex-1";
  const second = "btn btn-soft flex-1";
  const link = "btn btn-quiet btn-small";
  return (
    <section className="card border border-line p-5">
      <p className="text-sm font-semibold text-muted [overflow-wrap:anywhere]">For: {message.task}</p>
      <h2 className="mt-0.5 text-2xl font-bold leading-snug [overflow-wrap:anywhere]">
        {opened ? `Did you send it to ${message.to}?` : `Your message to ${message.to}`}
      </h2>
      <p className="mt-3 bubble whitespace-pre-line rounded-tr-md bg-lilac">{message.text}</p>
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
        <div className="-mb-2 mt-1 flex flex-wrap justify-center">
          {"share" in navigator && <button onClick={() => void share()} className={link}>Other apps</button>}
          <button onClick={() => void copy()} className={link}>{copied === "yes" ? "Copied" : "Copy"}</button>
          <button onClick={() => onAction("cancelled")} className={link}>Throw away</button>
        </div>
      )}
      {copied === "failed" && <p role="alert" className="text-sm font-semibold text-danger">Couldn&apos;t copy it. Press and hold the message above.</p>}
    </section>
  );
}
