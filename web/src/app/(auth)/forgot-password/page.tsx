import type { Metadata } from "next";

import { AuthHeading } from "@/features/auth/components/auth-heading";
import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";

export const metadata: Metadata = { title: "Forgot password | HRDotNet Performance" };

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeading title="Forgot your password?" description="No worries, we’ll send you reset instructions." />
      <ForgotPasswordForm />
    </>
  );
}
