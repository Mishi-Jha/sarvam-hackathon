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
  const round = "grid size-13 shrink-0 place-items-center rounded-full text-white transition-transform active:scale-95 disabled:opacity-40";

  function submit(event: FormEvent) {
    event.preventDefault();
    if (typing) props.onSubmit();
  }

  return (
    <form onSubmit={submit} className="flex items-center gap-2 rounded-full bg-mist p-1.5">
      {analyser ? (
        <>
          <button type="button" onClick={props.onCancelRecording} aria-label="Cancel recording" className="grid size-13 shrink-0 place-items-center rounded-full bg-white">
            <CloseIcon />
          </button>
          <Levels analyser={analyser} />
          <span role="status" className="sr-only">Listening</span>
        </>
      ) : (
        <input
          value={text}
          onChange={(e) => props.onText(e.target.value)}
          maxLength={500}
          aria-label={props.placeholder}
          placeholder={props.placeholder}
          enterKeyHint="send"
          className="min-h-13 min-w-0 flex-1 rounded-full bg-transparent px-4 pt-[0.2em] text-lg placeholder:text-muted"
        />
      )}
      {typing && !analyser ? (
        <button disabled={busy} aria-label="Send" className={`${round} bg-ink`}><SendIcon className="size-6" /></button>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={analyser ? props.onSendRecording : props.onRecord}
          aria-label={analyser ? "Finish and send" : "Speak"}
          className={`${round} bg-linear-to-b from-[#ff7a5c] to-[#e5402b] shadow-md ${analyser ? "listening" : ""}`}
        >
          {analyser ? <SendIcon className="size-6" /> : <MicIcon className="size-6" />}
        </button>
      )}
    </form>
  );
}
