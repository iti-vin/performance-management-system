import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Activity } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Toaster, toast } from "@/components/ui/toast";
import { useRedirectToast } from "@/features/auth/hooks/use-redirect-toast";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

const onLeave = vi.fn();

function Page() {
  const { isRedirecting, redirect } = useRedirectToast(onLeave);
  return (
    <button
      type="button"
      disabled={isRedirecting}
      onClick={() => redirect({ type: "success", title: "Password updated", description: "Sign in with it." })}
    >
      Send
    </button>
  );
}

const app = (mode: "visible" | "hidden") => (
  <Toaster>
    <Activity mode={mode}>
      <Page />
    </Activity>
  </Toaster>
);

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(async () => {
  await act(async () => toast.close());
  vi.useRealTimers();
});

const click = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(screen.getByRole("button", { name: "Send" }));
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

it("counts down, goes to log in after three seconds, and leaves the message to be read", async () => {
  render(app("visible"));
  await click();

  expect(await screen.findByText("Password updated")).toBeInTheDocument();
  const countdown = screen.getByTestId("toast-countdown");
  // The number changes every second: a screen reader hears the message once, not the count.
  expect(countdown).toHaveAttribute("aria-hidden", "true");
  expect(countdown).toHaveTextContent("Redirecting in 3s");
  await wait(1000);
  expect(countdown).toHaveTextContent("Redirecting in 2s");
  expect(replace).not.toHaveBeenCalled();

  await wait(1000);
  await wait(1000);
  expect(replace).toHaveBeenCalledExactlyOnceWith("/login");
  expect(onLeave).toHaveBeenCalledOnce();
  expect(screen.queryByTestId("toast-countdown")).not.toBeInTheDocument();
  expect(screen.getByText("Sign in with it.")).toBeInTheDocument();
});

it("does not redirect a user who left before the count ended", async () => {
  const view = render(app("visible"));
  await click();
  await wait(1000);
  view.rerender(app("hidden"));
  view.rerender(app("visible"));

  await wait(5000);

  expect(replace).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
});

it("does not redirect again when the kept page comes back", async () => {
  const view = render(app("visible"));
  await click();
  await wait(3000);
  view.rerender(app("hidden"));
  view.rerender(app("visible"));

  await wait(5000);

  expect(replace).toHaveBeenCalledOnce();
  expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
});
