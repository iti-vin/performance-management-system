"use server";

import { passwordResetSchema } from "@pms/shared-types";
import { cookies } from "next/headers";
import { postPasswordReset } from "@/features/auth/api/auth-requests";
import { passwordAnswer, type PasswordResult } from "./password-answer";
import { SESSION_COOKIE } from "./session-cookie";

/** Sets the new password with the token of the reset link. */
export async function resetPassword(input: unknown): Promise<PasswordResult> {
  const body = passwordResetSchema.safeParse(input);
  if (!body.success) return { message: "Check your details and try again." };
  const result = await passwordAnswer(() => postPasswordReset(body.data));
  // The backend ends every session of the account: drop the one of this browser too.
  if (result.isSuccess) (await cookies()).delete(SESSION_COOKIE);
  return result;
}
