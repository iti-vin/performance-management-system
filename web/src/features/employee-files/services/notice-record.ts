import { formatWorkspaceDate, formatWorkspaceTime } from "@/utils/workspace-date";

/** What only HR reads about a notice: the issuer, the read receipt, and the events. */
export interface NoticeRecord {
  issuedBy: string;
  readReceipt: string;
  entries: { id: string; title: string; line: string; reason: string | null }[];
}

interface NoticeEvent {
  eventId: string;
  action: string;
  actorId: string | null;
  occurredAt: string;
  reason?: string | null;
}

/** The words of the audit actions of a notice. An action outside the list shows as stored. */
const TITLES: Record<string, string> = {
  created: "Draft Created",
  updated: "Draft Updated",
  issued: "Notice Issued",
  read: "Notice Read",
  responded: "Explanation Submitted",
  closed: "Notice Closed",
  close_early: "Closed Early",
  cancelled: "Notice Cancelled",
};

/** The people are the masterlist of HR: the whole company. */
export function noticeRecordOf(
  issuedBy: string | null | undefined,
  events: readonly NoticeEvent[],
  people: readonly { employeeId: string; firstName: string; lastName: string }[],
): NoticeRecord {
  const names = new Map(people.map((person) => [person.employeeId, `${person.firstName} ${person.lastName}`]));
  const nameOf = (id: string | null) => (id ? names.get(id) : undefined) ?? "an unknown person";
  const read = events.find((event) => event.action === "read");
  return {
    issuedBy: issuedBy ? nameOf(issuedBy) : "Not issued",
    readReceipt: read ? `Read on ${formatWorkspaceDate(read.occurredAt)} at ${formatWorkspaceTime(read.occurredAt)}` : "Not yet read",
    entries: events.map((event) => ({
      id: event.eventId,
      title: TITLES[event.action] ?? event.action,
      line: `${formatWorkspaceDate(event.occurredAt)} by ${nameOf(event.actorId)}`,
      reason: event.reason ?? null,
    })),
  };
}
