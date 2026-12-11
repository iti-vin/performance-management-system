import { useSyncExternalStore } from "react";

const MOBILE_BREAKPOINT = 1024;
const MOBILE_QUERY = `(width < ${MOBILE_BREAKPOINT}px)`;

function subscribe(onChange: () => void) {
  const mediaQuery = window.matchMedia(MOBILE_QUERY);
  mediaQuery.addEventListener("change", onChange);
  return () => mediaQuery.removeEventListener("change", onChange);
}

function getSnapshot() {
  return window.matchMedia(MOBILE_QUERY).matches;
}

function getServerSnapshot() {
  return false;
}

/** False on the server and until the browser says otherwise: for work a phone must never start. */
export function useIsWide() {
  return useSyncExternalStore(subscribe, () => !getSnapshot(), () => false);
}

export function useIsMobile() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
