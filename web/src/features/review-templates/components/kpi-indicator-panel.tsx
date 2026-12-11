import { ChevronDownIcon, ChevronUpIcon, CopyIcon, Trash2Icon } from "lucide-react";
import { KPI_DIRECTIONS, type KpiDirection } from "@pms/shared-types";

import { RequiredMark } from "@/components/atoms/required-mark";
import { DefinitionGrid } from "@/components/molecules/definition-grid";
import { FormSelect } from "@/components/molecules/form-select";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupCard } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { KPI_DIRECTION_LABELS } from "@/constants/domain-labels";
import { DELETE_BUTTON_CLASS } from "@/features/review-templates/components/behavioral-card-header";
import { fieldMessages } from "@/features/review-templates/components/kpi-field-messages";
import { KpiNumberField } from "@/features/review-templates/components/kpi-number-field";
import { KpiScoringCriteria } from "@/features/review-templates/components/kpi-scoring-criteria";
import { useSortableIndicator } from "@/features/review-templates/components/kpi-sortable";
import {
  TARGET,
  WEIGHT,
  clampToMax,
  maxOf,
  type Indicator,
} from "@/features/review-templates/services/kpi-goal-template-model";

/** The units of the legacy builder. The API stores the unit as text. */
const MEASUREMENT_UNITS = ["Percentage", "Count", "Days", "Hours", "Currency"] as const;
const UNIT_OPTIONS = MEASUREMENT_UNITS.map((value) => ({ value, label: value }));
/** The short words of the design for the two directions. */
const DIRECTION_CHOICES: Record<KpiDirection, string> = { higher_is_better: "Higher", lower_is_better: "Lower" };
const CONTROL = "min-h-pms-touch rounded-pms-control";

interface KpiIndicatorPanelProps {
  indicator: Indicator;
  /** Its place in the list, from zero. */
  index: number;
  count: number;
  isPreview: boolean;
  /** The details page shows a saved version as it is stored. */
  isReadOnly: boolean;
  /** A saved indicator of a published template keeps its unit and direction. */
  isLocked: boolean;
  messages: Readonly<Record<string, string>>;
  onChange: (changes: Partial<Indicator>) => void;
  onMove: (by: -1 | 1) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

function CardHead({ index, count, isPreview, grip, onMove, onDuplicate, onRemove, headingId }: KpiIndicatorPanelProps & { grip: React.ReactNode; headingId: string }) {
  const number = index + 1;
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
      <div className="flex items-center gap-2">
        {!isPreview && grip}
        <h3 id={headingId} className="rounded-pms-tag border border-border bg-muted px-2 py-1 text-pms-label font-semibold uppercase">
          Indicator {number}
        </h3>
      </div>
      {!isPreview && (
        <div className="flex flex-wrap items-center gap-1">
          <Button type="button" variant="ghost" size="icon" className="min-h-pms-touch min-w-pms-touch" aria-label={`Move indicator ${number} up`} disabled={index === 0} onClick={() => onMove(-1)}>
            <ChevronUpIcon aria-hidden="true" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="min-h-pms-touch min-w-pms-touch" aria-label={`Move indicator ${number} down`} disabled={index === count - 1} onClick={() => onMove(1)}>
            <ChevronDownIcon aria-hidden="true" />
          </Button>
          <span aria-hidden="true" className="mx-1 h-6 w-px bg-border" />
          <Button type="button" variant="outline" className="min-h-pms-touch rounded-pms-control" aria-label={`Duplicate indicator ${number}`} onClick={onDuplicate}>
            <CopyIcon aria-hidden="true" />
            Duplicate
          </Button>
          <Button type="button" variant="destructive" className={`min-h-pms-touch rounded-pms-control border ${DELETE_BUTTON_CLASS}`} aria-label={`Delete indicator ${number}`} onClick={onRemove}>
            <Trash2Icon aria-hidden="true" />
            Delete
          </Button>
        </div>
      )}
    </div>
  );
}

function Details({ indicator, isPreview, messages, onChange }: KpiIndicatorPanelProps) {
  const { invalidProps, inlineError } = fieldMessages(messages);
  const nameId = `${indicator.id}-name`;
  const descriptionId = `${indicator.id}-description`;
  return (
    <div className="grid min-w-0 gap-4">
      <div className="grid gap-1">
        <h4 className="text-pms-body font-semibold">Indicator Details</h4>
        <p className="text-pms-label text-muted-foreground">Identify the performance indicator and describe what it measures.</p>
      </div>
      {isPreview ? (
        <DefinitionGrid
          columns={1}
          items={[
            { label: "Indicator Name", value: indicator.name || null },
            { label: "Description", value: <span className="whitespace-pre-wrap">{indicator.description || "Not set"}</span> },
          ]}
        />
      ) : (
        <>
          <Field>
            <FieldLabel htmlFor={nameId} className="gap-0 text-pms-label">
              Indicator Name
              <RequiredMark />
            </FieldLabel>
            <Input
              id={nameId}
              {...invalidProps(nameId)}
              required
              maxLength={300}
              placeholder="Enter indicator name"
              value={indicator.name}
              className={CONTROL}
              onChange={(event) => onChange({ name: event.currentTarget.value })}
            />
            {inlineError(nameId)}
          </Field>
          <Field>
            <FieldLabel htmlFor={descriptionId} className="text-pms-label">
              Description
            </FieldLabel>
            <Textarea
              id={descriptionId}
              maxLength={2000}
              placeholder="Enter description"
              value={indicator.description}
              className={CONTROL}
              onChange={(event) => onChange({ description: event.currentTarget.value })}
            />
          </Field>
        </>
      )}
    </div>
  );
}

function Measurement(props: KpiIndicatorPanelProps) {
  const { indicator, isPreview, isLocked, messages, onChange } = props;
  const directionLabel = `${indicator.id}-direction-label`;
  return (
    <div className="grid min-w-0 content-start gap-4">
      <div className="grid gap-1">
        <h4 className="text-pms-body font-semibold">{"Target & Measurement"}</h4>
        <p className="text-pms-label text-muted-foreground">Set the expected target, measurement unit, and how achievement is scored.</p>
      </div>
      {isPreview ? (
        <DefinitionGrid
          columns={1}
          items={[
            { label: "Measurement Unit", value: indicator.unit || null },
            { label: TARGET.label, value: indicator.target || null },
            { label: WEIGHT.label, value: indicator.weight || null },
            { label: "Achievement Direction", value: KPI_DIRECTION_LABELS[indicator.direction] },
          ]}
        />
      ) : (
        <>
          <FormSelect
            id={`${indicator.id}-unit`}
            error={messages[`${indicator.id}-unit`]}
            label="Measurement Unit"
            required
            disabled={isLocked}
            value={indicator.unit || null}
            options={UNIT_OPTIONS}
            onChange={(unit) => onChange({ unit, target: clampToMax(indicator.target, maxOf("target", { ...indicator, unit })) })}
          />
          {[TARGET, WEIGHT].map((spec) => (
            <KpiNumberField key={spec.field} indicator={indicator} spec={spec} messages={messages} onChange={onChange} />
          ))}
          <div className="grid gap-2">
            <p id={directionLabel} className="text-pms-label font-medium">
              Achievement Direction
              <RequiredMark />
            </p>
            <RadioGroup
              aria-labelledby={directionLabel}
              className="grid-cols-2"
              disabled={isLocked}
              value={indicator.direction}
              onValueChange={(direction) => onChange({ direction: direction as KpiDirection })}
            >
              {KPI_DIRECTIONS.map((direction) => (
                <RadioGroupCard key={direction} value={direction} className="group flex-row justify-start gap-2 px-3 disabled:cursor-not-allowed disabled:opacity-60">
                  <span aria-hidden="true" className="grid size-4 place-items-center rounded-full border border-input group-data-checked:border-primary">
                    <span className="size-2 rounded-full group-data-checked:bg-primary" />
                  </span>
                  {DIRECTION_CHOICES[direction]}
                </RadioGroupCard>
              ))}
            </RadioGroup>
          </div>
        </>
      )}
    </div>
  );
}

/** One indicator of the template: its details, then its target beside its five scoring levels. */
export function KpiIndicatorPanel(props: KpiIndicatorPanelProps) {
  const { indicator, index, isPreview, isReadOnly, messages, onChange } = props;
  const headingId = `${indicator.id}-heading`;
  const card = useSortableIndicator(indicator.id, `Drag indicator ${index + 1}`);

  return (
    <div {...card.box} className={`min-w-0 ${card.boxClass}`}>
      <FieldSet aria-labelledby={headingId} className="@container min-w-0 gap-5 rounded-pms-card border border-border bg-card p-4 sm:p-5">
        <CardHead {...props} grip={card.grip} headingId={headingId} />
        <Details {...props} />
        <div className="grid min-w-0 gap-6 border-t border-border pt-5 @2xl:grid-cols-2">
          <Measurement {...props} />
          <KpiScoringCriteria
            indicator={indicator}
            isPreview={isPreview}
            showStored={isReadOnly && indicator.isOtherScoring}
            error={messages[`${indicator.id}-tiers`]}
            onChange={onChange}
          />
        </div>
      </FieldSet>
    </div>
  );
}
