"use client";

import type { FocusEvent } from "react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import type { RegisterOptions } from "react-hook-form";
import { useForm } from "react-hook-form";

import {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
} from "@/features/auth/services/auth-credentials";
import { useLoginLock } from "@/features/auth/hooks/use-login-lock";
import { submitCredentials } from "@/features/auth/services/submit-credentials";
import { useSignInSplash } from "@/stores/sign-in-splash";

interface CredentialsFields {
  identifier: string;
  password: string;
  rememberMe: boolean;
}

type CredentialName = "identifier" | "password";

const REQUIRED_TEXT = (message: string) => ({
  required: message,
  validate: (value: string) => value.trim() !== "" || message,
});

export function useCredentialsForm() {
  const router = useRouter();
  const lock = useLoginLock();
  const { release } = lock;
  const {
    control,
    register,
    getFieldState,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    formState: { errors, isSubmitted, isSubmitting },
  } = useForm<CredentialsFields>({
    mode: "onTouched",
    defaultValues: { identifier: "", password: "", rememberMe: false },
  });
  const hasInvalidCredentials = errors.password?.type === "invalidCredentials";
  const isIdentifierInvalid = Boolean(errors.identifier) || hasInvalidCredentials;

  useEffect(() => {
    function resetRestoredLogin(event: PageTransitionEvent) {
      if (!event.persisted) return;
      reset();
      release();
    }

    window.addEventListener("pageshow", resetRestoredLogin);
    return () => window.removeEventListener("pageshow", resetRestoredLogin);
  }, [reset, release]);

  function clearInvalidCredentials() {
    if (getFieldState("password").error?.type === "invalidCredentials") {
      clearErrors("password");
    }
  }

  function registerCredentialField(
    name: CredentialName,
    options: RegisterOptions<CredentialsFields, CredentialName>,
  ) {
    const field = register(name, options);
    return {
      ...field,
      onBlur(event: FocusEvent<HTMLInputElement>) {
        if (
          event.currentTarget.value !== "" ||
          getFieldState(name).isTouched ||
          isSubmitted
        ) {
          return field.onBlur(event);
        }
      },
    };
  }

  const submit = handleSubmit(async (fields) => {
    const result = await submitCredentials("login", {
      identifier: fields.identifier,
      password: fields.password,
      rememberMe: fields.rememberMe,
    });
    if (result.isSuccess) {
      reset();
      useSignInSplash.getState().open();
      router.replace("/");
      return;
    }
    if (result.kind === "locked" && result.retryAfterSeconds) {
      lock.start(result.retryAfterSeconds, result.message);
      return;
    }
    if (result.kind === "invalidCredentials") {
      setError(
        "password",
        { type: result.kind, message: result.message },
        { shouldFocus: true },
      );
      return;
    }
    const visibleFields: CredentialName[] = ["identifier", "password"];
    const fieldMessages = new Map<CredentialName, Set<string>>();
    const formMessages = new Set<string>();
    for (const { field, message } of result.details ?? []) {
      const input = visibleFields.find((name) => name === field);
      if (!input) {
        formMessages.add(message);
        continue;
      }
      const messages = fieldMessages.get(input) ?? new Set<string>();
      messages.add(message);
      fieldMessages.set(input, messages);
    }
    for (const [field, messages] of fieldMessages) {
      setError(field, {
        type: "server",
        message: [...messages].join(" "),
      });
    }
    if (formMessages.size || !fieldMessages.size) {
      setError("root", { message: [...formMessages].join(" ") || result.message });
    }
  });

  return {
    control,
    isSubmitting,
    lockSecondsLeft: lock.secondsLeft,
    lockNotice: lock.notice,
    errors,
    hasInvalidCredentials,
    isIdentifierInvalid,
    submit,
    fields: {
      identifier: registerCredentialField("identifier", {
        ...REQUIRED_TEXT("Enter your email or username."),
        // A lock belongs to one login name: another name may log in.
        onChange: () => {
          clearInvalidCredentials();
          release();
        },
      }),
      password: registerCredentialField("password", {
        required: "Enter your password.",
        minLength: {
          value: MIN_PASSWORD_LENGTH,
          message: `Enter at least ${MIN_PASSWORD_LENGTH} characters.`,
        },
        maxLength: {
          value: MAX_PASSWORD_LENGTH,
          message: `Enter no more than ${MAX_PASSWORD_LENGTH} characters.`,
        },
        onChange: clearInvalidCredentials,
      }),
    },
  };
}
