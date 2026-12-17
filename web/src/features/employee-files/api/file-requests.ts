import "server-only";

import { createAuthorized, getAuthorized, postAuthorized, putAuthorized } from "@/api/authorized-requests";

/** `?employeeId=` when one employee is asked for. The id is a checked GUID. */
const forEmployee = (employeeId?: string) => (employeeId ? `?employeeId=${encodeURIComponent(employeeId)}` : "");

export function fetchFileEmployees(accessToken: string) {
  return getAuthorized("nte-employees", accessToken);
}

export function fetchOwnEmployeeProfile(accessToken: string) {
  return getAuthorized("employees/me/profile", accessToken);
}

export function fetchNotices(accessToken: string, employeeId?: string) {
  return getAuthorized(`nte-notices${forEmployee(employeeId)}`, accessToken);
}

export function fetchNotice(accessToken: string, noticeId: string) {
  return getAuthorized(`nte-notices/${noticeId}`, accessToken);
}

export function fetchNoticeHistory(accessToken: string, noticeId: string) {
  return getAuthorized(`nte-notices/${noticeId}/history`, accessToken);
}

export function fetchJournalEntries(accessToken: string, employeeId?: string) {
  return getAuthorized(`journal-entries${forEmployee(employeeId)}`, accessToken);
}

export function postNotice(accessToken: string, body: unknown) {
  return createAuthorized("nte-notices", accessToken, body);
}

export function putNotice(accessToken: string, noticeId: string, body: unknown) {
  return putAuthorized(`nte-notices/${noticeId}`, accessToken, body);
}

/** An action on a notice: issuance, read-receipt, response, closure, or cancellation. */
export function postNoticeAction(accessToken: string, noticeId: string, action: string, body?: unknown) {
  return postAuthorized(`nte-notices/${noticeId}/${action}`, accessToken, body ?? {});
}

export function postJournalEntry(accessToken: string, body: unknown) {
  return createAuthorized("journal-entries", accessToken, body);
}
