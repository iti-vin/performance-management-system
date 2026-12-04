import { useSyncExternalStore } from "react";

/** `useSearchParams` as Next gives it: a change of the address by `history.replaceState` shows at once. */
const listeners = new Set<() => void>();
const replaceState = window.history.replaceState.bind(window.history);
window.history.replaceState = (...args) => {
  replaceState(...args);
  for (const listener of listeners) listener();
};

export function useSearchParams() {
  const search = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => window.location.search,
  );
  return new URLSearchParams(search);
}
