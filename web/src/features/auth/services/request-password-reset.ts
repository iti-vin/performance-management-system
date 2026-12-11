"use server";

import { passwordResetRequestSchema } from "@pms/shared-types";
import { postPasswordResetRequest } from "@/features/auth/api/auth-requests";
import { passwordAnswer, type PasswordResult } from "./password-answer";

/** Asks for a reset mail. Success does not mean that the address has an account. */
export async function requestPasswordReset(input: unknown): Promise<PasswordResult> {
  const body = passwordResetRequestSchema.safeParse(input);
  if (!body.success) return { message: "Enter a valid email address." };
  return passwordAnswer(() => postPasswordResetRequest(body.data));
}
