import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { api } from "./api";

const KEY = "doit-voice";
const LANGUAGE_KEY = "doit-voice-language";
const CHANGED = "doit-voice-changed";
// A very short silent clip. Playing it during a tap lets iPhones play later replies.
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
}

export type VoiceLanguage = "en" | "hi";
const readLanguage = (): VoiceLanguage => (localStorage.getItem(LANGUAGE_KEY) === "hi" ? "hi" : "en");

/** Plays spoken replies, one at a time. Text is always on screen too, so a failure here is silent. */
export function useVoice() {
  const enabled = useSyncExternalStore(subscribe, () => localStorage.getItem(KEY) !== "off", () => true);
  const language = useSyncExternalStore(subscribe, readLanguage, () => "en" as const);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [speaking, setSpeaking] = useState(false);
  /** The daily limit is why the last reply was silent. */
  const [limited, setLimited] = useState(false);

  const stop = useCallback(() => audio.current?.pause(), []);
  const unlock = useCallback(() => {
    if (audio.current) return;
    audio.current = new Audio(SILENCE);
    audio.current.play().catch(() => {});
  }, []);
  const start = useCallback((url: string) => {
    audio.current ??= new Audio();
    audio.current.onplaying = () => {
      setSpeaking(true);
      setLimited(false);
    };
    audio.current.onpause = audio.current.onended = () => setSpeaking(false);
    audio.current.onerror = () => {
      setSpeaking(false);
      api<{ limitReached: boolean }>("/api/voice", { cache: "no-store" }).then((v) => setLimited(v.limitReached), () => {});
    };
    audio.current.src = url;
    audio.current.play().catch(() => {});
  }, []);
  /** Speaks a server route in the chosen language, unless spoken replies are off. */
  const play = useCallback(
    (route: string) => {
      if (localStorage.getItem(KEY) !== "off") start(`${route}${route.includes("?") ? "&" : "?"}lang=${readLanguage()}`);
    },
    [start],
  );
  /** Changes the language and plays a short sample, stored with the app so it costs nothing. */
  const setLanguage = useCallback(
    (next: VoiceLanguage) => {
      localStorage.setItem(LANGUAGE_KEY, next);
      window.dispatchEvent(new Event(CHANGED));
      if (localStorage.getItem(KEY) !== "off") start(`/voice/${next}.mp3`);
    },
    [start],
  );
  const toggle = useCallback(() => {
    localStorage.setItem(KEY, enabled ? "off" : "on");
    if (enabled) audio.current?.pause();
    window.dispatchEvent(new Event(CHANGED));
  }, [enabled]);

  useEffect(() => stop, [stop]);
  return { enabled, language, speaking, limited, play, setLanguage, stop, unlock, toggle };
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
      onError("The mic doesn't work in this browser. Type instead.");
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
          ? "Allow the mic, or type instead."
          : "No mic found. Type instead.",
      );
    } finally {
      setStarting(false);
    }
  }

  return { recording: analyser !== null, analyser, start, send: () => finish(true), cancel: () => finish(false) };
}
