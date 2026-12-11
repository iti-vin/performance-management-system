import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Toaster, toast } from "@/components/ui/toast";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";
import { resetPassword } from "@/features/auth/services/reset-password";

vi.mock("@/features/auth/services/reset-password", () => ({ resetPassword: vi.fn() }));
const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

const INVALID = "This reset link is invalid or has expired.";

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(async () => {
  await act(async () => toast.close());
  vi.useRealTimers();
  window.history.replaceState(null, "", "/");
});

function open(hash: string) {
  window.history.replaceState(null, "", `/reset-password${hash}`);
  render(
    <StrictMode>
      <Toaster>
        <ResetPasswordForm />
      </Toaster>
    </StrictMode>,
  );
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

async function fill(user: ReturnType<typeof userEvent.setup>, password: string, confirm: string) {
  await user.type(screen.getByLabelText("New password"), password);
  await user.type(screen.getByLabelText("Confirm password"), confirm);
  await user.click(screen.getByRole("button", { name: "Update Password" }));
}

it("takes the token from the address, then takes it out of the address bar", async () => {
  vi.mocked(resetPassword).mockResolvedValueOnce({ isSuccess: true, message: "" });
  const user = open("#token=link-token");
  expect(window.location.hash).toBe("");

  await fill(user, "new-password", "new-password");

  expect(resetPassword).toHaveBeenCalledWith({ token: "link-token", password: "new-password", confirmPassword: "new-password" });
  expect(await screen.findByText("Password updated")).toBeInTheDocument();
  expect(screen.getByText(/All active sessions have been secured/)).toBeInTheDocument();
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(replace).toHaveBeenCalledWith("/login");
});

it("shows the rules under each field before it sends anything", async () => {
  const user = open("#token=link-token");

  await fill(user, "short", "other");

  expect(await screen.findByText("Enter at least 8 characters.")).toBeVisible();
  expect(screen.getByLabelText("New password")).toHaveAccessibleDescription("Enter at least 8 characters.");
  expect(screen.getByLabelText("Confirm password")).toHaveAccessibleDescription("Passwords do not match.");
  expect(screen.getByLabelText("New password")).toHaveAttribute("autocomplete", "new-password");
  expect(screen.getByLabelText("Confirm password")).toHaveAttribute("autocomplete", "new-password");
  expect(resetPassword).not.toHaveBeenCalled();
});

it("offers a new link when the address holds no token", () => {
  open("");

  expect(screen.getByRole("alert")).toHaveTextContent(INVALID);
  expect(screen.getByRole("link", { name: "Ask for a new link" })).toHaveAttribute("href", "/forgot-password");
  expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Back to Login" })).toHaveAttribute("href", "/login");
});

it("offers a new link when the backend refuses the token", async () => {
  vi.mocked(resetPassword).mockResolvedValueOnce({ kind: "invalidLink", message: "This reset link is invalid or has expired" });
  const user = open("#token=old-token");

  await fill(user, "new-password", "new-password");

  expect(await screen.findByRole("alert")).toHaveTextContent(INVALID);
  expect(screen.getByRole("link", { name: "Ask for a new link" })).toBeInTheDocument();
});

it("keeps the form when the service cannot answer", async () => {
  vi.mocked(resetPassword).mockResolvedValueOnce({ message: "The authentication service is unavailable. Try again." });
  const user = open("#token=link-token");

  await fill(user, "new-password", "new-password");

  expect(await screen.findByRole("alert")).toHaveTextContent("The authentication service is unavailable. Try again.");
  expect(screen.getByLabelText("New password")).toHaveValue("new-password");
});
