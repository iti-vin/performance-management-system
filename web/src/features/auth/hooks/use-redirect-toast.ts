"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { toast } from "@/components/ui/toast";

const REDIRECT_SECONDS = 3;
/** The message stays long enough to be read on the log in page. */
const TOAST_MS = (REDIRECT_SECONDS + 10) * 1000;

interface RedirectMessage {
  type: "success" | "info";
  title: string;
  description: ReactNode;
  icon?: ReactNode;
}

/** Shows a toast that counts down, then goes to log in. */
export function useRedirectToast(onLeave: () => void) {
  const router = useRouter();
  const [isRedirecting, setIsRedirecting] = useState(false);
  const leave = useEffectEvent(() => {
    setIsRedirecting(false);
    onLeave();
    router.replace("/login");
  });

  useEffect(() => {
    if (!isRedirecting) return;
    const timer = window.setTimeout(leave, REDIRECT_SECONDS * 1000);
    return () => {
      window.clearTimeout(timer);
      // The user left first. Next keeps the page: it must not redirect when it comes back.
      setIsRedirecting(false);
    };
  }, [isRedirecting]);

  function redirect({ icon, ...message }: RedirectMessage) {
    toast.add({ ...message, timeout: TOAST_MS, data: { icon, redirectSeconds: REDIRECT_SECONDS } });
    setIsRedirecting(true);
  }

  return { isRedirecting, redirect };
}
