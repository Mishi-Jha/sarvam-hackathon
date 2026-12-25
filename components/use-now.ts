import { useSyncExternalStore } from "react";

const TICK_MS = 15_000;
let now = 0;

function subscribe(onChange: () => void) {
  const tick = () => {
    now = Date.now();
    onChange();
  };
  tick();
  const timer = setInterval(tick, TICK_MS);
  // Phones pause timers in the background, so catch up as soon as the app is visible.
  document.addEventListener("visibilitychange", tick);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", tick);
  };
}

/** The current time, updated every 15 seconds. 0 until the page is running in the browser. */
export const useNow = () => useSyncExternalStore(subscribe, () => now, () => 0);
