import "server-only";

import type { LoginRequestDto, PasswordResetDto, PasswordResetRequestDto } from "@pms/shared-types";
import { apiClient } from "@/api/api-client";
import { getApiUrl } from "@/api/api-url";

function postAuth(path: string, body: object) {
  const url = getApiUrl(path);
  if (!url) return null;

  return apiClient.post<unknown>(url, body, {
    responseType: "json",
    transitional: { silentJSONParsing: false },
    signal: AbortSignal.timeout(10_000),
    validateStatus: (code) => code < 300 || code >= 400,
  });
}

export const postCredentials = (body: LoginRequestDto) => postAuth("auth/login", body);
export const postPasswordResetRequest = (body: PasswordResetRequestDto) => postAuth("auth/password-reset-requests", body);
export const postPasswordReset = (body: PasswordResetDto) => postAuth("auth/password-resets", body);

export function fetchCurrentUser(accessToken: string) {
  const url = getApiUrl("auth/me");
  if (!url) return null;

  return apiClient.get<unknown>(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    responseType: "json",
    signal: AbortSignal.timeout(10_000),
    validateStatus: (status) => status === 200 || status === 401,
  });
}

export function postRefreshToken(accessToken: string) {
  const url = getApiUrl("auth/refresh-token");
  if (!url) return null;

  return fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ accessToken }),
    cache: "no-store",
    signal: AbortSignal.timeout(5_000),
  });
}
