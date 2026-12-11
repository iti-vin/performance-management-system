"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { toast } from "@/components/ui/toast";

/** A save that stayed on its page. One at a time: a second save replaces the words of the first. */
export function toastSaved(title: string, description: string) {
  toast.success(title, { id: "saved", description });
}

interface SavedToastProps {
  /** The `?saved=` flag: it names the toast, so a second run replaces it. */
  flag: string;
  /** A template notice has a type of its own, which styles/surfaces.css tints. */
  type: "success" | "error" | "template-published" | "template-draft";
  title: string;
  description: string;
  /** Stands where the icon of a type stands: a type of its own has none. */
  icon?: ReactNode;
}

/**
 * Says once what the save before this page did, as a toast, and takes `?saved=` out of the
 * address so that a reload says nothing again.
 */
export function SavedToast({ flag, type, title, description, icon }: SavedToastProps) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // After the effects of this commit: the toaster subscribes in one, above this page.
    const timer = setTimeout(() => {
      toast.add({ id: `saved:${flag}`, type, title, description, data: icon ? { icon } : undefined });
      const params = new URLSearchParams(window.location.search);
      params.delete("saved");
      router.replace(params.size > 0 ? `${pathname}?${params}` : pathname, { scroll: false });
    });
    return () => clearTimeout(timer);
  }, [flag, type, title, description, icon, router, pathname]);

  return null;
}
