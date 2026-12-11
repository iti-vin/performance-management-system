"use client";

import Link from "next/link";
import { useEffect, useId } from "react";
import { CircleAlert } from "lucide-react";
import { Controller } from "react-hook-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { forgetListMemory } from "@/components/organisms/list-memory";
import { AUTH_BUTTON_CLASS, AUTH_INPUT_CLASS, AUTH_LINK_CLASS } from "@/constants/auth-visual";
import { PasswordInput } from "@/features/auth/components/password-input";
import { useCredentialsForm } from "@/features/auth/hooks/use-credentials-form";
import { leaveSignedInDocument } from "@/utils/signed-in-document";

function buttonText(isSubmitting: boolean, lockSecondsLeft: number): string {
  if (isSubmitting) return "Please wait…";
  if (lockSecondsLeft === 0) return "Log in";
  const minutes = String(Math.floor(lockSecondsLeft / 60)).padStart(2, "0");
  const seconds = String(lockSecondsLeft % 60).padStart(2, "0");
  return `Try again in ${minutes}:${seconds}`;
}

export function CredentialsForm() {
  const id = useId();
  const {
    control,
    isSubmitting,
    lockSecondsLeft,
    lockNotice,
    errors,
    hasInvalidCredentials,
    isIdentifierInvalid,
    submit,
    fields,
  } = useCredentialsForm();

  // Every way out of a session ends here: the next user starts with no list state of the last one.
  useEffect(() => {
    forgetListMemory();
    leaveSignedInDocument();
  }, []);

  return (
    <form
      method="post"
      noValidate
      onSubmit={submit}
      className="grid gap-6"
    >
      <FieldGroup className="gap-5">
        <Field data-invalid={isIdentifierInvalid}>
          <FieldLabel htmlFor={`${id}-identifier`}>Email or username</FieldLabel>
          <Input
            {...fields.identifier}
            id={`${id}-identifier`}
            autoComplete="username"
            placeholder="Enter username"
            required
            readOnly={isSubmitting}
            aria-invalid={isIdentifierInvalid}
            aria-describedby={
              errors.identifier
                ? `${id}-identifier-error`
                : hasInvalidCredentials
                  ? `${id}-password-error`
                  : undefined
            }
            className={AUTH_INPUT_CLASS}
          />
          <FieldError
            id={`${id}-identifier-error`}
            errors={[errors.identifier]}
          />
        </Field>
        <Field data-invalid={Boolean(errors.password)}>
          <FieldLabel htmlFor={`${id}-password`}>Password</FieldLabel>
          <PasswordInput
            visibilityLabel="password"
            {...fields.password}
            id={`${id}-password`}
            autoComplete="current-password"
            placeholder="Enter your password"
            required
            readOnly={isSubmitting}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? `${id}-password-error` : undefined}
          />
          <FieldError id={`${id}-password-error`} errors={[errors.password]} />
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Controller
            control={control}
            name="rememberMe"
            render={({ field }) => (
              <Field orientation="horizontal" className="w-auto gap-2.5">
                <Checkbox id={`${id}-remember`} checked={field.value} onCheckedChange={field.onChange} />
                <FieldLabel htmlFor={`${id}-remember`} className="font-normal text-muted-foreground">
                  Remember me
                </FieldLabel>
              </Field>
            )}
          />
          <Link href="/forgot-password" className={AUTH_LINK_CLASS}>
            Forgot password?
          </Link>
        </div>
      </FieldGroup>
      {errors.root?.message && (
        <Alert variant="destructive">
          <CircleAlert aria-hidden="true" />
          <AlertDescription>{errors.root.message}</AlertDescription>
        </Alert>
      )}
      {/* Read aloud at the start and the end of a lock. The countdown on the button is not. */}
      <p role="status" className="text-pms-label empty:sr-only">
        {lockNotice}
      </p>
      <Button
        type="submit"
        disabled={isSubmitting || lockSecondsLeft > 0}
        className={`mt-6 ${AUTH_BUTTON_CLASS}`}
      >
        {isSubmitting && <Spinner aria-hidden="true" role="presentation" />}
        {buttonText(isSubmitting, lockSecondsLeft)}
      </Button>
    </form>
  );
}
