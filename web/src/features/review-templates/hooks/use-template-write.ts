import { useRef, useTransition } from "react";

/** Lock immediately, before React renders the disabled write controls. */
export function useTemplateWrite() {
  const inFlight = useRef(false);
  const [isPending, startTransition] = useTransition();

  function write(action: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    startTransition(async () => {
      try {
        await action();
      } finally {
        inFlight.current = false;
      }
    });
  }

  return { isPending, write };
}
