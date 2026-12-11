import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { refreshAccessToken } from "@/features/auth/services/refresh-session";
import { sessionCookieOptions } from "@/features/auth/services/session-cookie";
import { needsRefresh } from "@/features/auth/services/session-guard";

const NOW = 1_800_000_000;

function tokenExpiringIn(seconds: number, claims: object = {}) {
  const payload = btoa(JSON.stringify({ sub: "1", exp: NOW + seconds, ...claims }))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `header.${payload}.signature`;
}

describe("needsRefresh", () => {
  it("is true in the last ten minutes of a live token", () => {
    expect(needsRefresh(tokenExpiringIn(600), NOW)).toBe(true);
    expect(needsRefresh(tokenExpiringIn(1), NOW)).toBe(true);
  });

  it("is false for a remembered session, which is never renewed", () => {
    expect(needsRefresh(tokenExpiringIn(600, { rem: true }), NOW)).toBe(false);
  });

  it("is false for a fresh token, an expired token, and no token", () => {
    expect(needsRefresh(tokenExpiringIn(601), NOW)).toBe(false);
    expect(needsRefresh(tokenExpiringIn(0), NOW)).toBe(false);
    expect(needsRefresh("garbage", NOW)).toBe(false);
    expect(needsRefresh(undefined, NOW)).toBe(false);
  });
});

describe("sessionCookieOptions", () => {
  it("is httpOnly, and ends with the browser for a session that is not remembered", () => {
    const options = sessionCookieOptions();

    expect(options).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
    expect(options).not.toHaveProperty("maxAge");
  });

  it("stays for the time of a remembered session, at most seven days", () => {
    expect(sessionCookieOptions(3600)).toMatchObject({ httpOnly: true, maxAge: 3600 });
    expect(sessionCookieOptions(999_999).maxAge).toBe(7 * 24 * 60 * 60);
  });
});

describe("refreshAccessToken", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("PMS_API_BASE_URL", "http://localhost:4000/");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    fetchMock.mockReset();
  });

  it("posts the current token and returns the new one", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ accessToken: "new-token", expiresIn: 7200 }),
    );

    await expect(refreshAccessToken("old-token")).resolves.toEqual({
      accessToken: "new-token",
      expiresIn: 7200,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:4000/auth/refresh-token",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ accessToken: "old-token" }),
      }),
    );
  });

  it("returns null when the backend rejects the token", async () => {
    fetchMock.mockResolvedValue(Response.json({}, { status: 401 }));

    await expect(refreshAccessToken("old-token")).resolves.toBeNull();
  });

  it("returns null when the body is not a token response", async () => {
    fetchMock.mockResolvedValue(Response.json({ accessToken: "" }));

    await expect(refreshAccessToken("old-token")).resolves.toBeNull();
  });

  it("returns null when the backend is unreachable or not configured", async () => {
    fetchMock.mockRejectedValue(new Error("connect ECONNREFUSED"));
    await expect(refreshAccessToken("old-token")).resolves.toBeNull();

    vi.stubEnv("PMS_API_BASE_URL", "");
    await expect(refreshAccessToken("old-token")).resolves.toBeNull();
  });
});
