"use client";

import { useEffect, useRef, type FormEvent } from "react";
import { CameraIcon, CloseIcon, MicIcon, SendIcon } from "./icons";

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
  /** Left out while a question is open, because a photo is not an answer. */
  onPhoto?: () => void;
  onSendRecording: () => void;
  onCancelRecording: () => void;
};

export function Dock(props: Props) {
  const { text, busy, analyser } = props;
  const typing = text.trim().length > 0;
  const round = "grid size-13 shrink-0 place-items-center rounded-xl press disabled:opacity-45";

  function submit(event: FormEvent) {
    event.preventDefault();
    if (typing) props.onSubmit();
  }

  return (
    <form onSubmit={submit} className="flex items-center gap-2.5 pr-1">
      {analyser ? (
        <>
          <button type="button" onClick={props.onCancelRecording} aria-label="Cancel recording" className="press grid size-13 shrink-0 place-items-center rounded-xl bg-white">
            <CloseIcon />
          </button>
          <Levels analyser={analyser} />
          <span role="status" className="sr-only">Listening</span>
        </>
      ) : (
        <>
          {props.onPhoto && (
            <button type="button" disabled={busy} onClick={props.onPhoto} aria-label="Add a photo of a notice or bill" className={`${round} bg-aqua`}>
              <CameraIcon className="size-6" />
            </button>
          )}
          <input
            value={text}
            onChange={(e) => props.onText(e.target.value)}
            maxLength={500}
            aria-label={props.placeholder}
            placeholder={props.placeholder}
            enterKeyHint="send"
            className="field min-h-13 min-w-0 flex-1 text-lg placeholder:text-muted"
          />
        </>
      )}
      {typing && !analyser ? (
        <button disabled={busy} aria-label="Send" className={`${round} bg-mint`}><SendIcon className="size-6" /></button>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={analyser ? props.onSendRecording : props.onRecord}
          aria-label={analyser ? "Finish and send" : "Speak"}
          className={`${round} bg-mic ${analyser ? "listening" : ""}`}
        >
          {analyser ? <SendIcon className="size-6" /> : <MicIcon className="size-6" />}
        </button>
      )}
    </form>
  );
}
