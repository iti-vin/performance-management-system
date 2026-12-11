import { REMEMBERED_SESSION_SECONDS } from "@pms/shared-types";

/** Name of the httpOnly cookie that holds the backend access token. */
export const SESSION_COOKIE = "pms-session";

/**
 * Cookie options of the session. Without `rememberedSeconds` the cookie ends with the browser,
 * which matters on a shared computer; the token inside still ends on its own time. A remembered
 * session keeps its cookie for that time, at most seven days.
 */
export function sessionCookieOptions(rememberedSeconds?: number) {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(rememberedSeconds && { maxAge: Math.min(rememberedSeconds, REMEMBERED_SESSION_SECONDS) }),
  } as const;
}
