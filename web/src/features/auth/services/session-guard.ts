import { z } from "zod";

/**
 * Route guard rules, kept apart from `proxy.ts` so they can be tested.
 *
 * The guard is a gate for pages, not authorization. It cannot check the token
 * signature, because the signing secret belongs to the backend alone. It reads
 * the `exp` claim only, so an expired cookie sends the user back to log in.
 * The backend checks the signature and the user on every API call.
 */

/** Pages for people who are not logged in. A logged-in user is sent away from them. */
const AUTH_PAGES = ["/login", "/forgot-password"] as const;

/** The page of a reset link opens for everyone: the link may arrive in a browser that is logged in. */
const OPEN_PAGES = ["/reset-password"] as const;

const LOGIN_PATH = "/login";
const HOME_PATH = "/";

const tokenPayloadSchema = z.object({ exp: z.number(), rem: z.boolean().optional() });

export type GuardDecision =
  | { action: "next"; clearSession: boolean }
  | { action: "redirect"; to: string; clearSession: boolean };

function readClaims(token: string) {
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const parsed = tokenPayloadSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** The `exp` claim of a JWT in seconds, or null when the token cannot be read. */
export function readTokenExpiry(token: string): number | null {
  return readClaims(token)?.exp ?? null;
}

/** Refresh a token in its last ten minutes. The backend refuses an expired one. */
const REFRESH_WINDOW_SECONDS = 600;

/** True when the token is still valid and close enough to its end to renew. A remembered one never is. */
export function needsRefresh(token: string | undefined, nowSeconds: number) {
  const claims = token ? readClaims(token) : null;
  if (!claims || claims.rem) return false;
  const remaining = claims.exp - nowSeconds;
  return remaining > 0 && remaining <= REFRESH_WINDOW_SECONDS;
}

function isOneOf(pages: readonly string[], pathname: string) {
  return pages.some((page) => pathname === page || pathname.startsWith(`${page}/`));
}

export function isAuthPage(pathname: string) {
  return isOneOf(AUTH_PAGES, pathname);
}

/**
 * What to do with a request. `clearSession` is true when the cookie exists but
 * cannot be used, so the browser drops it instead of sending it again.
 */
export function decideRoute(
  pathname: string,
  token: string | undefined,
  nowSeconds: number,
): GuardDecision {
  const expiry = token ? readTokenExpiry(token) : null;
  const hasSession = expiry !== null && expiry > nowSeconds;
  const clearSession = Boolean(token) && !hasSession;

  if (isOneOf(OPEN_PAGES, pathname)) return { action: "next", clearSession };
  if (hasSession) {
    return isAuthPage(pathname)
      ? { action: "redirect", to: HOME_PATH, clearSession: false }
      : { action: "next", clearSession: false };
  }
  return isAuthPage(pathname)
    ? { action: "next", clearSession }
    : { action: "redirect", to: LOGIN_PATH, clearSession };
}
