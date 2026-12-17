import { notFound } from "next/navigation";

import { employeeActions } from "@/features/pip/components/employee-actions";
import { PipNotice } from "@/features/pip/components/pip-notice";
import { PlanDetail } from "@/features/pip/components/plan-detail";
import { PlanRecord } from "@/features/pip/components/plan-record";
import { staffOutcomes } from "@/features/pip/components/staff-outcomes";
import { staffPlanning } from "@/features/pip/components/staff-planning";
import { PIP_HISTORY_LABELS } from "@/constants/domain-labels";
import { finalOutcomeOf } from "@/features/pip/services/final-outcome";
import { activatePlan, cancelPlan, closePlan } from "@/features/pip/services/pip-actions";
import { getPlan, getPlanHistory, getScopedEmployees } from "@/features/pip/services/pip-reader";
import { titleOf } from "@/features/pip/services/plan-title";
import { planVersion } from "@/features/pip/services/plan-version";
import { planningHref } from "@/features/pip/services/planning-links";
import { workspaceDay } from "@/utils/workspace-date";

export interface PlanContentProps {
  params: Promise<{ "plan-id": string }>;
}

export async function PlanContent({ params }: PlanContentProps) {
  const { "plan-id": planId } = await params;
  const result = await getPlan(planId);
  if (result.kind === "not_found") notFound();
  if (result.kind !== "ok") return <div className="p-pms-gutter"><PipNotice kind={result.kind} /></div>;

  const view = result.data;
  const today = workspaceDay(new Date());
  const title = titleOf(view.plan);
  if (view.viewer === "employee") {
    if (view.plan.state === "draft") notFound();
    const own = employeeActions(view.plan, today);
    return (
      <PlanRecord key={planId} title={title} state={view.plan.state} subjectAction={own.actions}>
        <PlanDetail view={view} today={today} weekActions={own.weekActions} />
      </PlanRecord>
    );
  }

  const { plan } = view;
  const isDraft = plan.state === "draft";
  const [employees, events] = await Promise.all([getScopedEmployees(), isDraft ? null : getPlanHistory(planId)]);
  const people = employees.kind === "ok" ? employees.data : [];
  const names = new Map(people.map((person) => [person.employeeId, `${person.firstName} ${person.lastName}`]));
  const employeeName = names.get(plan.employeeId);
  const position = people.find((person) => person.employeeId === plan.employeeId)?.position;
  const history = events?.kind === "ok" ? events.data.map((event) => ({
    title: PIP_HISTORY_LABELS[event.action] ?? event.action,
    person: event.actorId ? names.get(event.actorId) ?? "Not recorded" : "System",
    occurredAt: event.occurredAt,
    reason: event.reason ?? undefined,
  })) : undefined;
  const planning = staffPlanning(plan);
  const weekOutcomes = staffOutcomes(plan, today);
  const isActive = plan.state === "active";
  const isAwaiting = plan.state === "awaiting_planning";
  const finalOutcome = finalOutcomeOf(plan);
  const canAddWeek = planning.canAddWeek && (!finalOutcome || finalOutcome.hasUnmetLatestWeek);
  const planningLink = isDraft || isAwaiting || canAddWeek
    ? { label: isDraft ? "Edit Plan" : isAwaiting ? "Configure Plan" : "Add Weekly Plan", href: planningHref(planId, isActive) }
    : undefined;

  return (
    <PlanRecord key={planId} title={title} subtitle={[employeeName, position].filter(Boolean).join(" · ")}
      state={plan.state} version={planVersion(plan)} history={history} planning={planningLink}
      actions={isDraft || isAwaiting || isActive ? {
        activate: isDraft ? activatePlan.bind(null, planId) : undefined,
        cancel: isDraft ? undefined : cancelPlan.bind(null, planId),
        close: finalOutcome ? closePlan.bind(null, planId) : undefined,
      } : undefined}>
      <PlanDetail view={view} today={today} employeeName={employeeName} authorName={names.get(plan.createdBy ?? "")}
        coverage={planning.panel}
        configureHref={isAwaiting ? planningLink?.href : undefined}
        weekActions={(week) => <>{planning.weekActions(week)}{weekOutcomes(week)}</>} />
    </PlanRecord>
  );
}
