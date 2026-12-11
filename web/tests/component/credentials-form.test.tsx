import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { CredentialsForm } from "@/features/auth/components/credentials-form";
import { submitCredentials } from "@/features/auth/services/submit-credentials";
import { useSignInSplash } from "@/stores/sign-in-splash";

vi.mock("@/features/auth/services/submit-credentials", () => ({
  submitCredentials: vi.fn(),
}));

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

it("clears both fields before navigating after a successful login", async () => {
  vi.mocked(submitCredentials).mockResolvedValueOnce({
    isSuccess: true,
    message: "Logged in.",
  });
  const user = userEvent.setup();
  render(<CredentialsForm />);
  const identifier = screen.getByLabelText("Email or username");
  const password = screen.getByLabelText("Password");
  await user.type(identifier, "admin001");
  await user.type(password, "password123");
  await user.click(screen.getByRole("button", { name: "Log in" }));

  expect(identifier).toHaveValue("");
  expect(password).toHaveValue("");
  expect(replace).toHaveBeenCalledWith("/");
});

it("clears login credentials when restoring the page from browser history", async () => {
  const user = userEvent.setup();
  render(<CredentialsForm />);
  const identifier = screen.getByLabelText("Email or username");
  const password = screen.getByLabelText("Password");
  await user.type(identifier, "admin001");
  await user.type(password, "password123");

  fireEvent(window, new PageTransitionEvent("pageshow", { persisted: true }));

  expect(identifier).toHaveValue("");
  expect(password).toHaveValue("");
});

it("shows backend validation on the matching inputs and keeps unmapped messages visible", async () => {
  vi.mocked(submitCredentials).mockResolvedValueOnce({
    message: "The request contains invalid fields.",
    details: [
      { field: "identifier", code: "MAX_LENGTH", message: "Identifier is too long." },
      { field: "password", code: "MIN_LENGTH", message: "Password is too short." },
      { field: "employeeCode", code: "INVALID", message: "Employee code is invalid." },
    ],
  });
  const user = userEvent.setup();
  render(<CredentialsForm />);
  const identifier = screen.getByLabelText("Email or username");
  const password = screen.getByLabelText("Password");
  await user.type(identifier, "admin001");
  await user.type(password, "password123");
  await user.click(screen.getByRole("button", { name: "Log in" }));

  expect(await screen.findByText("Identifier is too long.")).toBeVisible();
  expect(identifier).toHaveAccessibleDescription("Identifier is too long.");
  expect(password).toHaveAccessibleDescription("Password is too short.");
  expect(screen.getByText("Employee code is invalid.")).toBeVisible();
  expect(identifier).toHaveValue("admin001");
});

it("marks both login fields invalid and links them to one inline error", async () => {
  const message = "Email, username, or password is incorrect.";
  vi.mocked(submitCredentials).mockResolvedValueOnce({
    message,
    kind: "invalidCredentials",
  });
  const user = userEvent.setup();
  render(<CredentialsForm />);
  const identifier = screen.getByLabelText("Email or username");
  const password = screen.getByLabelText("Password");

  expect(identifier).toHaveValue("");
  expect(password).toHaveValue("");
  // The browser's own password manager may fill both: the app saves neither.
  expect(identifier).toHaveAttribute("autocomplete", "username");
  expect(password).toHaveAttribute("autocomplete", "current-password");
  expect(identifier.closest("form")).not.toHaveAttribute("autocomplete");
  await user.type(identifier, "admin001");
  await user.type(password, "wrong-password");
  await user.click(screen.getByRole("button", { name: "Log in" }));

  expect(await screen.findByText(message)).toHaveAttribute(
    "data-slot",
    "field-error",
  );
  expect(identifier).toHaveAttribute("aria-invalid", "true");
  expect(password).toHaveAttribute("aria-invalid", "true");
  expect(identifier).toHaveAccessibleDescription(message);
  expect(password).toHaveAccessibleDescription(message);

  await user.type(password, "1");
  expect(identifier).toHaveAttribute("aria-invalid", "false");
  expect(password).toHaveAttribute("aria-invalid", "false");
  expect(screen.queryByText(message)).not.toBeInTheDocument();
});

it.each([
  ["left alone", false],
  ["ticked", true],
])("sends rememberMe when the box is %s", async (_state, isTicked) => {
  vi.mocked(submitCredentials).mockClear().mockResolvedValueOnce({ isSuccess: true, message: "Logged in." });
  const user = userEvent.setup();
  render(<CredentialsForm />);
  const box = screen.getByRole("checkbox", { name: "Remember me" });
  expect(box).not.toBeChecked();
  if (isTicked) await user.click(box);
  await user.type(screen.getByLabelText("Email or username"), "admin001");
  await user.type(screen.getByLabelText("Password"), "fixture-pass");
  await user.click(screen.getByRole("button", { name: "Log in" }));

  expect(submitCredentials).toHaveBeenCalledWith("login", {
    identifier: "admin001",
    password: "fixture-pass",
    rememberMe: isTicked,
  });
});

it.each([
  ["opens after a login", { isSuccess: true, message: "Logged in." }, true],
  ["stays closed after a refused login", { message: "Wrong.", kind: "invalidCredentials" as const }, false],
])("the sign in splash %s", async (_case, result, isOpen) => {
  useSignInSplash.setState({ isOpen: false });
  vi.mocked(submitCredentials).mockReset().mockResolvedValueOnce(result);
  const user = userEvent.setup();
  render(<CredentialsForm />);
  await user.type(screen.getByLabelText("Email or username"), "admin001");
  await user.type(screen.getByLabelText("Password"), "fixture-pass");

  await user.click(screen.getByRole("button", { name: "Log in" }));

  expect(useSignInSplash.getState().isOpen).toBe(isOpen);
});

it("links to the forgot password page, with the placeholders of the design", () => {
  render(<CredentialsForm />);

  expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute("href", "/forgot-password");
  expect(screen.getByLabelText("Email or username")).toHaveAttribute("placeholder", "Enter username");
  expect(screen.getByLabelText("Password")).toHaveAttribute("placeholder", "Enter your password");
});

async function lockTheLogin(seconds: number) {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.mocked(submitCredentials).mockResolvedValueOnce({
    kind: "locked",
    retryAfterSeconds: seconds,
    message: "Too many attempts. Log in is paused.",
  });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  render(<CredentialsForm />);
  await user.type(screen.getByLabelText("Email or username"), "admin001");
  await user.type(screen.getByLabelText("Password"), "wrong-password");
  await user.click(screen.getByRole("button", { name: "Log in" }));
  return user;
}

it("disables the login button with a countdown while the login is locked, then enables it", async () => {
  await lockTheLogin(62);

  const button = await screen.findByRole("button", { name: "Try again in 01:02" });
  expect(button).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent("Too many attempts. Log in is paused.");
  // A region removed from the screen is not announced: it stays in the page, out of sight.
  expect(screen.getByRole("status")).toHaveClass("empty:sr-only");

  await act(() => vi.advanceTimersByTimeAsync(3_000));
  expect(button).toHaveAccessibleName("Try again in 00:59");
  expect(screen.getByRole("status")).not.toHaveTextContent("00:59");

  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(screen.getByRole("button", { name: "Log in" })).toBeEnabled();
  expect(screen.getByRole("status")).toHaveTextContent("You can try to log in again.");
  vi.useRealTimers();
});

it("sends nothing while locked, and frees the button when another name is typed", async () => {
  const user = await lockTheLogin(900);
  await screen.findByRole("button", { name: "Try again in 15:00" });
  vi.mocked(submitCredentials).mockClear();

  await user.type(screen.getByLabelText("Password"), "{Enter}");
  expect(submitCredentials).not.toHaveBeenCalled();

  await user.type(screen.getByLabelText("Email or username"), "x");
  expect(screen.getByRole("button", { name: "Log in" })).toBeEnabled();
  expect(screen.getByRole("status").textContent).toBe("");
  vi.useRealTimers();
});
