import { TriangleAlertIcon } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { ApiReadResult } from "@/services/api-read";

const NOTICES = {
  signed_out: { title: "Session ended", description: "Log in again to read reports." },
  forbidden: { title: "Reports are for HR and managers", description: "Your account cannot open reports." },
  unavailable: { title: "Reports are unavailable", description: "We could not load the report. Reload the page, or try again in a few minutes." },
} as const;

export function ReportNotice({ kind }: { kind: Exclude<ApiReadResult<unknown>["kind"], "ok"> }) {
  const { title, description } = NOTICES[kind === "not_found" ? "unavailable" : kind];
  return (
    <Alert variant="destructive" role="alert">
      <TriangleAlertIcon aria-hidden="true" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>{description}</AlertDescription>
    </Alert>
  );
}
