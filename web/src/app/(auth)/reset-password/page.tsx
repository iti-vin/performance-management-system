import type { Metadata } from "next";

import { AuthHeading } from "@/features/auth/components/auth-heading";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";

export const metadata: Metadata = { title: "Set new password | HRDotNet Performance" };

export default function ResetPasswordPage() {
  return (
    <>
      <AuthHeading title="Set new password" description="Use 8 to 16 characters." />
      <ResetPasswordForm />
    </>
  );
}
