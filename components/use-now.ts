import { useSyncExternalStore } from "react";

const TICK_MS = 15_000;
let now = 0;
let ahead = 0;
let update = () => {};

function subscribe(onChange: () => void) {
  const tick = () => {
    now = Date.now() + ahead;
    onChange();
  };
  update = tick;
  tick();
  const timer = setInterval(tick, TICK_MS);
  // Phones pause timers in the background, so catch up as soon as the app is visible.
  document.addEventListener("visibilitychange", tick);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", tick);
  };
}

/** Moves the app's clock forward for demo mode. */
export function setDemoClock(minutes: number) {
  if (ahead === minutes * 60_000) return;
  ahead = minutes * 60_000;
  update();
}

/** The current time, updated every 15 seconds. 0 until the page is running in the browser. */
export const useNow = () => useSyncExternalStore(subscribe, () => now, () => 0);
