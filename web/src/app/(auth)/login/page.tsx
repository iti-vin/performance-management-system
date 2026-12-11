import type { Metadata } from "next";

import { AuthHeading } from "@/features/auth/components/auth-heading";
import { CredentialsForm } from "@/features/auth/components/credentials-form";

export const metadata: Metadata = { title: "Log in | HRDotNet Performance" };

export default function LoginPage() {
  return (
    <>
      <AuthHeading
        title="Log into your workspace"
        description="Log in to track your milestones and celebrate your wins."
      />
      <CredentialsForm />
    </>
  );
}
