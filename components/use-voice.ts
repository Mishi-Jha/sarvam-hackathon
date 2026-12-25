import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

const KEY = "doit-voice";
const CHANGED = "doit-voice-changed";
// A very short silent clip. Playing it during a tap lets iPhones play later replies.
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
}

/** Plays spoken replies, one at a time. Text is always on screen too, so a failure here is silent. */
export function useVoice() {
  const enabled = useSyncExternalStore(subscribe, () => localStorage.getItem(KEY) !== "off", () => true);
  const audio = useRef<HTMLAudioElement | null>(null);

  const stop = useCallback(() => audio.current?.pause(), []);
  const unlock = useCallback(() => {
    if (audio.current) return;
    audio.current = new Audio(SILENCE);
    audio.current.play().catch(() => {});
  }, []);
  const play = useCallback((url: string) => {
    if (localStorage.getItem(KEY) === "off") return;
    audio.current ??= new Audio();
    audio.current.src = url;
    audio.current.play().catch(() => {});
  }, []);
  const toggle = useCallback(() => {
    localStorage.setItem(KEY, enabled ? "off" : "on");
    if (enabled) audio.current?.pause();
    window.dispatchEvent(new Event(CHANGED));
  }, [enabled]);

  useEffect(() => stop, [stop]);
  return { enabled, play, stop, unlock, toggle };
}

// Saaras accepts at most 30 seconds, so stop a little earlier.
const MAX_MS = 28_000;
const TYPES = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"];

type Recording = { recorder: MediaRecorder; stream: MediaStream; context: AudioContext; timer: number; keep: boolean };

/** Records one clip at a time. */
export function useRecorder() {
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [starting, setStarting] = useState(false);
  const current = useRef<Recording | null>(null);

  const finish = useCallback((keep: boolean) => {
    const recording = current.current;
    if (!recording || recording.recorder.state === "inactive") return;
    recording.keep = keep;
    recording.recorder.stop();
  }, []);

  useEffect(() => () => finish(false), [finish]);

  /** onAudio gets the clip, unless the user cancels. */
  async function start(onAudio: (audio: Blob) => void, onError: (message: string) => void) {
    if (starting || current.current) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      onError("Is browser mein mic nahi chalta. Likh kar bata do.");
      return;
    }
    setStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const recorder = new MediaRecorder(stream, { mimeType: TYPES.find((t) => MediaRecorder.isTypeSupported(t)) });
      const context = new AudioContext();
      const node = context.createAnalyser();
      node.fftSize = 64;
      context.createMediaStreamSource(stream).connect(node);

      const chunks: Blob[] = [];
      const recording: Recording = {
        recorder, stream, context, keep: true,
        timer: window.setTimeout(() => finish(true), MAX_MS),
      };
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = () => {
        clearTimeout(recording.timer);
        stream.getTracks().forEach((t) => t.stop());
        void context.close();
        current.current = null;
        setAnalyser(null);
        if (recording.keep) onAudio(new Blob(chunks, { type: recorder.mimeType }));
      };
      current.current = recording;
      recorder.start();
      setAnalyser(node);
    } catch (error) {
      onError(
        (error as Error).name === "NotAllowedError"
          ? "Mic ki permission do, ya likh kar bata do."
          : "Mic nahi mila. Likh kar bata do.",
      );
    } finally {
      setStarting(false);
    }
  }

  return { recording: analyser !== null, analyser, start, send: () => finish(true), cancel: () => finish(false) };
}
