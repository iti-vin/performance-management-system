import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Toaster, toast } from "@/components/ui/toast";
import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";
import { requestPasswordReset } from "@/features/auth/services/request-password-reset";

vi.mock("@/features/auth/services/request-password-reset", () => ({ requestPasswordReset: vi.fn() }));
const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(async () => {
  await act(async () => toast.close());
  vi.useRealTimers();
});

function start() {
  render(
    <Toaster>
      <ForgotPasswordForm />
    </Toaster>,
  );
  return {
    user: userEvent.setup({ advanceTimers: vi.advanceTimersByTime }),
    email: screen.getByLabelText("Email"),
    send: screen.getByRole("button", { name: "Reset Password" }),
  };
}

it("asks for an email address under the field, and drops the error as it is fixed", async () => {
  const { user, email, send } = start();

  await user.click(send);
  expect(await screen.findByText("Enter your email address.")).toBeVisible();
  expect(email).toHaveAccessibleDescription("Enter your email address.");
  await user.type(email, "jane");
  expect(screen.getByText("Enter a valid email address.")).toBeVisible();
  await user.type(email, "@example.com");
  expect(screen.queryByText("Enter a valid email address.")).not.toBeInTheDocument();
  expect(requestPasswordReset).not.toHaveBeenCalled();
});

it("shows the check your email toast, then goes to log in", async () => {
  vi.mocked(requestPasswordReset).mockResolvedValueOnce({ isSuccess: true, message: "" });
  const { user, email, send } = start();
  await user.type(email, "jane@example.com");

  await user.click(send);

  expect(requestPasswordReset).toHaveBeenCalledWith({ email: "jane@example.com" });
  expect(await screen.findByText("Check your email")).toBeInTheDocument();
  expect(screen.getByText("jane@example.com").closest("[data-slot='toast-description']")).toHaveTextContent(
    "If jane@example.com has an account, we've sent a password reset link to it. Please check your inbox, and your spam or junk folder if it doesn't arrive within a minute. This link expires in 15 minutes.",
  );
  expect(send).toBeDisabled();
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(replace).toHaveBeenCalledWith("/login");
  expect(email).toHaveValue("");
});

it("shows why a request failed and stays on the page", async () => {
  vi.mocked(requestPasswordReset).mockResolvedValueOnce({ message: "Too many attempts. Wait a few minutes and try again." });
  const { user, email, send } = start();
  await user.type(email, "jane@example.com");

  await user.click(send);

  expect(await screen.findByRole("alert")).toHaveTextContent("Too many attempts. Wait a few minutes and try again.");
  expect(screen.queryByText("Check your email")).not.toBeInTheDocument();
  expect(send).toBeEnabled();
});

it("leads back to log in", () => {
  start();

  expect(screen.getByRole("link", { name: "Back to Login" })).toHaveAttribute("href", "/login");
});
