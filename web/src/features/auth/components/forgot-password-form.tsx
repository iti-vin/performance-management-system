"use client";

import { passwordResetRequestSchema } from "@pms/shared-types";
import { MailCheck } from "lucide-react";
import { useId } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { AUTH_BUTTON_CLASS, AUTH_INPUT_CLASS } from "@/constants/auth-visual";
import { BackToLogin } from "@/features/auth/components/back-to-login";
import { FormAlert } from "@/features/auth/components/form-alert";
import { useRedirectToast } from "@/features/auth/hooks/use-redirect-toast";
import { requestPasswordReset } from "@/features/auth/services/request-password-reset";

const isEmail = (value: string) =>
  passwordResetRequestSchema.shape.email.safeParse(value).success || "Enter a valid email address.";

export function ForgotPasswordForm() {
  const id = useId();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<{ email: string }>({ defaultValues: { email: "" } });
  const { isRedirecting, redirect } = useRedirectToast(reset);

  const submit = handleSubmit(async ({ email }) => {
    const address = email.trim();
    const result = await requestPasswordReset({ email: address });
    if (!result.isSuccess) {
      setError("root", { message: result.message });
      return;
    }
    redirect({
      type: "info",
      title: "Check your email",
      icon: <MailCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-(color:--pms-feedback-info)" />,
      description: (
        <>
          If <strong className="font-semibold break-all text-foreground">{address}</strong> has an account, we&apos;ve
          sent a password reset link to it. Please check your inbox, and your spam or junk folder if it doesn&apos;t
          arrive within a minute. This link expires in 15 minutes.
        </>
      ),
    });
  });

  return (
    <form method="post" noValidate onSubmit={submit} className="grid gap-6">
      <Field data-invalid={Boolean(errors.email)}>
        <FieldLabel htmlFor={`${id}-email`}>Email</FieldLabel>
        <Input
          {...register("email", { required: "Enter your email address.", validate: isEmail })}
          id={`${id}-email`}
          type="email"
          autoComplete="email"
          placeholder="Enter email address"
          required
          readOnly={isSubmitting || isRedirecting}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? `${id}-email-error` : undefined}
          className={AUTH_INPUT_CLASS}
        />
        <FieldError id={`${id}-email-error`} errors={[errors.email]} />
      </Field>
      {errors.root?.message && <FormAlert message={errors.root.message} />}
      <Button type="submit" disabled={isSubmitting || isRedirecting} className={AUTH_BUTTON_CLASS}>
        {isSubmitting && <Spinner aria-hidden="true" role="presentation" />}
        {isSubmitting ? "Please wait…" : "Reset Password"}
      </Button>
      <BackToLogin />
    </form>
  );
}
