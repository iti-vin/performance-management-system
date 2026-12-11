import { PlusIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { fieldMessages } from "@/features/review-templates/components/kpi-field-messages";
import { KpiIndicatorPanel } from "@/features/review-templates/components/kpi-indicator-panel";
import { KpiSortable } from "@/features/review-templates/components/kpi-sortable";
import type {
  Indicator,
  KpiGoalTemplate,
} from "@/features/review-templates/services/kpi-goal-template-model";
import {
  ADD_INDICATOR_ID,
  totalWeightOf,
} from "@/features/review-templates/services/kpi-template-errors";

interface KpiIndicatorListProps {
  template: KpiGoalTemplate;
  isPreview: boolean;
  isReadOnly: boolean;
  /** The indicators a published template already has: their unit and direction are fixed. */
  lockedIds: ReadonlySet<string>;
  messages: Readonly<Record<string, string>>;
  onChange: (id: string, changes: Partial<Indicator>) => void;
  /** Puts the indicator `from` where the indicator `to` is. */
  onPlace: (from: string, to: string) => void;
  onDuplicate: (id: string) => void;
  onRemove: (id: string) => void;
  onAdd: () => void;
}

/** The indicators of the template, one card each, with the way to add one and the total of the weights. */
export function KpiIndicatorList({
  template,
  isPreview,
  isReadOnly,
  lockedIds,
  messages,
  onChange,
  onPlace,
  onDuplicate,
  onRemove,
  onAdd,
}: KpiIndicatorListProps) {
  const { invalidProps, inlineError } = fieldMessages(messages);
  const totalWeight = totalWeightOf(template);
  const ids = template.indicators.map((indicator) => indicator.id);

  const addButton = (
    <Button
      id={ADD_INDICATOR_ID}
      {...invalidProps(ADD_INDICATOR_ID)}
      type="button"
      variant="outline"
      className="min-h-pms-touch w-full rounded-pms-control border-primary text-primary"
      onClick={onAdd}
    >
      <PlusIcon aria-hidden="true" />
      Add indicator
    </Button>
  );

  return (
    <section aria-labelledby="indicators-heading" className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-pms-card border border-border bg-card p-4 sm:p-5">
        <div className="grid min-w-0 flex-1 basis-80 gap-1">
          <h2 id="indicators-heading" className="text-pms-section-title">
            Performance Indicators
          </h2>
          <p className="text-pms-table text-muted-foreground">
            Define the measurable indicators, targets, and criteria used to evaluate goal performance.
          </p>
        </div>
        <div className="ml-auto grid justify-items-end gap-1">
          <p
            id="total-weight"
            tabIndex={-1}
            aria-describedby={messages["total-weight"] ? "total-weight-error" : undefined}
            className="text-pms-label font-semibold tabular-nums"
          >
            Total weight: {Number.isFinite(totalWeight) ? Number(totalWeight.toFixed(2)) : "-"}% of 100%
          </p>
          {inlineError("total-weight")}
        </div>
      </div>
      <KpiSortable ids={ids} nameOf={(id) => `indicator ${ids.indexOf(id) + 1}`} onMove={onPlace}>
        {template.indicators.map((indicator, index) => (
          <KpiIndicatorPanel
            key={indicator.id}
            indicator={indicator}
            index={index}
            count={template.indicators.length}
            isPreview={isPreview}
            isReadOnly={isReadOnly}
            isLocked={lockedIds.has(indicator.id)}
            messages={messages}
            onChange={(changes) => onChange(indicator.id, changes)}
            onMove={(by) => onPlace(indicator.id, ids[index + by] ?? indicator.id)}
            onDuplicate={() => onDuplicate(indicator.id)}
            onRemove={() => onRemove(indicator.id)}
          />
        ))}
      </KpiSortable>
      {template.indicators.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>No indicators yet</EmptyTitle>
            <EmptyDescription>
              Each indicator defines a measurable outcome, its target, and its share of the total weight.
            </EmptyDescription>
          </EmptyHeader>
          {!isPreview && (
            <EmptyContent>
              {inlineError(ADD_INDICATOR_ID)}
              {addButton}
            </EmptyContent>
          )}
        </Empty>
      ) : (
        !isPreview && addButton
      )}
    </section>
  );
}
