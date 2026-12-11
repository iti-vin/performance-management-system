"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { AUTH_BUTTON_CLASS, AUTH_LINK_CLASS } from "@/constants/auth-visual";
import { BackToLogin } from "@/features/auth/components/back-to-login";
import { FormAlert } from "@/features/auth/components/form-alert";
import { PasswordInput } from "@/features/auth/components/password-input";
import { useLinkToken } from "@/features/auth/hooks/use-link-token";
import { useRedirectToast } from "@/features/auth/hooks/use-redirect-toast";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/features/auth/services/auth-credentials";
import { resetPassword } from "@/features/auth/services/reset-password";

interface PasswordFields {
  password: string;
  confirmPassword: string;
}

const PASSWORD_RULES = {
  required: "Enter your new password.",
  minLength: { value: MIN_PASSWORD_LENGTH, message: `Enter at least ${MIN_PASSWORD_LENGTH} characters.` },
  maxLength: { value: MAX_PASSWORD_LENGTH, message: `Enter no more than ${MAX_PASSWORD_LENGTH} characters.` },
};

export function ResetPasswordForm() {
  const id = useId();
  const token = useLinkToken();
  const [isRefused, setIsRefused] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PasswordFields>({ defaultValues: { password: "", confirmPassword: "" } });
  const { isRedirecting, redirect } = useRedirectToast(reset);

  const submit = handleSubmit(async (fields) => {
    const result = await resetPassword({ token, ...fields });
    if (result.kind === "invalidLink") return setIsRefused(true);
    if (!result.isSuccess) return setError("root", { message: result.message });
    redirect({
      type: "success",
      title: "Password updated",
      description:
        "Your hrdotnet Performance password has been changed successfully. All active sessions have been secured, and you can now sign in with your new credentials.",
    });
  });

  if (token === "" || isRefused) {
    return (
      <div className="grid gap-6">
        <FormAlert message="This reset link is invalid or has expired." />
        <Link href="/forgot-password" className={`${AUTH_LINK_CLASS} justify-self-center`}>
          Ask for a new link
        </Link>
        <BackToLogin />
      </div>
    );
  }

  const isBusy = isSubmitting || isRedirecting;

  return (
    <form method="post" noValidate onSubmit={submit} className="grid gap-6">
      <FieldGroup className="gap-5">
        <Field data-invalid={Boolean(errors.password)}>
          <FieldLabel htmlFor={`${id}-password`}>New password</FieldLabel>
          <PasswordInput
            visibilityLabel="new password"
            {...register("password", PASSWORD_RULES)}
            id={`${id}-password`}
            autoComplete="new-password"
            placeholder="Enter your new password"
            required
            readOnly={isBusy}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? `${id}-password-error` : undefined}
          />
          <FieldError id={`${id}-password-error`} errors={[errors.password]} />
        </Field>
        <Field data-invalid={Boolean(errors.confirmPassword)}>
          <FieldLabel htmlFor={`${id}-confirm`}>Confirm password</FieldLabel>
          <PasswordInput
            visibilityLabel="confirm password"
            {...register("confirmPassword", {
              required: "Confirm your new password.",
              validate: (value, fields) => value === fields.password || "Passwords do not match.",
              deps: "password",
            })}
            id={`${id}-confirm`}
            autoComplete="new-password"
            placeholder="Please confirm your password"
            required
            readOnly={isBusy}
            aria-invalid={Boolean(errors.confirmPassword)}
            aria-describedby={errors.confirmPassword ? `${id}-confirm-error` : undefined}
          />
          <FieldError id={`${id}-confirm-error`} errors={[errors.confirmPassword]} />
        </Field>
      </FieldGroup>
      {errors.root?.message && <FormAlert message={errors.root.message} />}
      <Button type="submit" disabled={isBusy} className={AUTH_BUTTON_CLASS}>
        {isSubmitting && <Spinner aria-hidden="true" role="presentation" />}
        {isSubmitting ? "Please wait…" : "Update Password"}
      </Button>
      <BackToLogin />
    </form>
  );
}
