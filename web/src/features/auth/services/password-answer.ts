import "server-only";

import { readApiError } from "@pms/shared-types";
import type { postPasswordReset } from "@/features/auth/api/auth-requests";

export type PasswordResult = { message: string; isSuccess?: boolean; kind?: "invalidLink" };

/** What the two password forms show. No message says whether an account exists. */
export async function passwordAnswer(send: () => ReturnType<typeof postPasswordReset>): Promise<PasswordResult> {
  try {
    const response = await send();
    if (!response) return { message: "The authentication service is not configured." };
    if (response.status >= 200 && response.status < 300) return { isSuccess: true, message: "" };
    if (response.status === 429) return { message: "Too many attempts. Wait a few minutes and try again." };
    // A refused link has no field details. A bad field has them.
    const error = response.status === 400 ? readApiError(response.data) : null;
    if (error && error.details.length === 0) return { kind: "invalidLink", message: error.message };
    return { message: "The request could not be completed. Try again." };
  } catch {
    return { message: "The authentication service is unavailable. Try again." };
  }
}
