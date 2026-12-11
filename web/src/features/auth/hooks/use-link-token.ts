"use client";

import { useEffect, useState } from "react";

/**
 * The token after `#` in the address of a reset link: null until it is read, "" when there
 * is none. It is kept in memory and taken out of the address bar and of this history entry.
 */
export function useLinkToken(): string | null {
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    function read() {
      const found = new URLSearchParams(window.location.hash.slice(1)).get("token");
      if (found !== null) window.history.replaceState(null, "", window.location.pathname);
      // Run again, with the address already clean, it keeps what it read.
      setToken((current) => found ?? current ?? "");
    }
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  return token;
}
