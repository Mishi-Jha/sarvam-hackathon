import { useCallback, useEffect, useState } from "react";
import { api, json } from "./api";

/** install: an iPhone, which allows notifications only from the Home Screen. */
export type PushState = "loading" | "unsupported" | "install" | "blocked" | "off" | "on";

const isIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const save = (subscription: PushSubscription, welcome: boolean) => {
  const { endpoint, keys } = subscription.toJSON();
  return api("/api/push", json("POST", { endpoint, keys, welcome }));
};

const SUBSCRIBE_MS = 30_000;

/** The browser registers with its maker's push service here, which can hang on a poor connection. */
async function subscribe(registration: ServiceWorkerRegistration, publicKey: string): Promise<PushSubscription> {
  let timer = 0;
  const tooLong = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => reject(new Error("Your browser is taking too long to turn this on. Check your internet and try again.")), SUBSCRIBE_MS);
  });
  try {
    return await Promise.race([registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey }), tooLong]);
  } finally {
    clearTimeout(timer);
  }
}

/** Reminders as notifications, for this browser. onChange: a task was changed from a notification. */
export function usePush(onChange: () => void) {
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function look(): Promise<PushState> {
      if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) {
        return isIphone() && !matchMedia("(display-mode: standalone)").matches ? "install" : "unsupported";
      }
      if (Notification.permission === "denied") return "blocked";
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      if (!subscription || Notification.permission !== "granted") return "off";
      // Saved again on each visit, in case the server's copy is gone.
      await save(subscription, false).catch(() => {});
      return "on";
    }
    look().then(setState, () => setState("unsupported"));
  }, []);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.addEventListener("message", onChange);
    return () => navigator.serviceWorker.removeEventListener("message", onChange);
  }, [onChange]);

  const turnOn = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      // Asked first, because browsers only allow the question straight after a tap.
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "blocked" : "off");
        return;
      }
      await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      const registration = await navigator.serviceWorker.ready;
      const { publicKey } = await api<{ publicKey: string }>("/api/push", { cache: "no-store" });
      // One made with another key would refuse our messages.
      await (await registration.pushManager.getSubscription())?.unsubscribe();
      const subscription = await subscribe(registration, publicKey);
      setState("on");
      await save(subscription, true);
    } catch (e) {
      setError(e instanceof DOMException ? "This browser couldn't turn on notifications. Try Chrome." : (e as Error).message);
    } finally {
      setBusy(false);
    }
  }, []);

  const turnOff = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const subscription = await (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription();
      if (subscription) {
        await api("/api/push", json("DELETE", { endpoint: subscription.endpoint }));
        await subscription.unsubscribe();
      }
      setState("off");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, []);

  return { state, busy, error, turnOn, turnOff };
}
