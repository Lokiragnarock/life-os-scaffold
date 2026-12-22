import { useSyncExternalStore } from "react";

function subscribe(listener: () => void) {
  const id = window.setInterval(listener, 15_000);
  return () => window.clearInterval(id);
}

const snapshot = () => Math.floor(Date.now() / 60_000) * 60_000;

export function useMinute(): number | null {
  return useSyncExternalStore(subscribe, snapshot, () => null);
}
