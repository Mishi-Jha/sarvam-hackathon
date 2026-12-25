"use client";

import { useEffect, useRef, type FormEvent } from "react";
import { CloseIcon, MicIcon, SendIcon } from "./icons";

const BARS = 21;

/** Bars that follow the voice, so the user can see they are being heard. */
function Levels({ analyser }: { analyser: AnalyserNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const data = new Uint8Array(analyser.frequencyBinCount);
    let frame = 0;
    const draw = () => {
      analyser.getByteFrequencyData(data);
      [...(box.current?.children ?? [])].forEach((bar, i) => {
        // Speech sits in the low bins, so mirror them around the middle.
        const level = data[Math.abs(i - (BARS - 1) / 2) + 1] / 255;
        (bar as HTMLElement).style.transform = `scaleY(${Math.max(0.12, level)})`;
      });
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [analyser]);
  return (
    <div ref={box} aria-hidden="true" className="flex h-12 flex-1 items-center justify-center gap-1">
      {Array.from({ length: BARS }, (_, i) => <span key={i} className="h-full w-1 rounded-full bg-mic" />)}
    </div>
  );
}

type Props = {
  text: string;
  placeholder: string;
  busy: boolean;
  analyser: AnalyserNode | null;
  onText: (text: string) => void;
  onSubmit: () => void;
  onRecord: () => void;
  onSendRecording: () => void;
  onCancelRecording: () => void;
};

export function Dock(props: Props) {
  const { text, busy, analyser } = props;
  const typing = text.trim().length > 0;
  const round = "grid size-16 shrink-0 place-items-center rounded-full text-white disabled:opacity-40";

  function submit(event: FormEvent) {
    event.preventDefault();
    if (typing) props.onSubmit();
  }

  return (
    <form onSubmit={submit} className="relative z-10 flex items-center gap-3 bg-white px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
      {analyser ? (
        <>
          <button type="button" onClick={props.onCancelRecording} aria-label="Recording cancel karo" className="grid size-12 shrink-0 place-items-center rounded-full bg-mist">
            <CloseIcon />
          </button>
          <Levels analyser={analyser} />
          <span role="status" className="sr-only">Sun raha hoon</span>
        </>
      ) : (
        <input
          value={text}
          onChange={(e) => props.onText(e.target.value)}
          maxLength={500}
          aria-label="Kya karna hai?"
          placeholder={props.placeholder}
          enterKeyHint="send"
          className="min-h-14 min-w-0 flex-1 rounded-full bg-mist px-5 text-lg placeholder:text-muted"
        />
      )}
      {typing && !analyser ? (
        <button disabled={busy} aria-label="Bhejo" className={`${round} bg-ink`}><SendIcon className="size-7" /></button>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={analyser ? props.onSendRecording : props.onRecord}
          aria-label={analyser ? "Bol diya, bhejo" : "Bol kar batao"}
          className={`${round} bg-mic ${analyser ? "listening" : ""}`}
        >
          {analyser ? <SendIcon className="size-7" /> : <MicIcon className="size-7" />}
        </button>
      )}
    </form>
  );
}
