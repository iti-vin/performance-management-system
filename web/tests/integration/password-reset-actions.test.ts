import { createApiError } from "@pms/shared-types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { requestPasswordReset } from "@/features/auth/services/request-password-reset";
import { resetPassword } from "@/features/auth/services/reset-password";

const { post, deleteCookie } = vi.hoisted(() => ({ post: vi.fn(), deleteCookie: vi.fn() }));

vi.mock("@/api/api-client", () => ({ apiClient: { post } }));
vi.mock("next/headers", () => ({ cookies: async () => ({ delete: deleteCookie }) }));

const WAIT = "Too many attempts. Wait a few minutes and try again.";
const body = { token: "link-token", password: "new-password", confirmPassword: "new-password" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("PMS_API_BASE_URL", "http://localhost:4000/");
});

afterEach(() => vi.unstubAllEnvs());

describe("requestPasswordReset", () => {
  it("sends the trimmed email", async () => {
    post.mockResolvedValueOnce({ status: 202, data: {} });

    await expect(requestPasswordReset({ email: " jane@example.com " })).resolves.toMatchObject({ isSuccess: true });
    expect(post).toHaveBeenCalledWith(
      "http://localhost:4000/auth/password-reset-requests",
      { email: "jane@example.com" },
      expect.any(Object),
    );
  });

  it("refuses what is not an email without calling the backend", async () => {
    await expect(requestPasswordReset({ email: "jane" })).resolves.toEqual({ message: "Enter a valid email address." });
    expect(post).not.toHaveBeenCalled();
  });

  it.each([
    [429, WAIT],
    [500, "The request could not be completed. Try again."],
  ])("answers %i with words that say nothing about the account", async (status, message) => {
    post.mockResolvedValueOnce({ status, data: {} });

    await expect(requestPasswordReset({ email: "jane@example.com" })).resolves.toEqual({ message });
  });

  it("says that the service is unavailable when the call fails", async () => {
    post.mockRejectedValueOnce(new Error("connect ECONNREFUSED"));

    await expect(requestPasswordReset({ email: "jane@example.com" })).resolves.toEqual({
      message: "The authentication service is unavailable. Try again.",
    });
  });
});

describe("resetPassword", () => {
  it("sets the password, and drops the session of this browser", async () => {
    post.mockResolvedValueOnce({ status: 200, data: {} });

    await expect(resetPassword(body)).resolves.toMatchObject({ isSuccess: true });
    expect(post).toHaveBeenCalledWith("http://localhost:4000/auth/password-resets", body, expect.any(Object));
    expect(deleteCookie).toHaveBeenCalledWith("pms-session");
  });

  it("tells a dead link apart from a bad field", async () => {
    const dead = createApiError({ status: 400, message: "This reset link is invalid or has expired", correlationId: "c" });
    post.mockResolvedValueOnce({ status: 400, data: dead });

    await expect(resetPassword(body)).resolves.toMatchObject({ kind: "invalidLink" });
    expect(deleteCookie).not.toHaveBeenCalled();
  });

  it("refuses two different passwords without calling the backend", async () => {
    await expect(resetPassword({ ...body, confirmPassword: "other-password" })).resolves.toEqual({
      message: "Check your details and try again.",
    });
    expect(post).not.toHaveBeenCalled();
  });

  it("says to wait when the API limits the requests", async () => {
    post.mockResolvedValueOnce({ status: 429, data: {} });

    await expect(resetPassword(body)).resolves.toEqual({ message: WAIT });
  });
});
