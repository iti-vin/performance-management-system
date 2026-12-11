import { RequiredMark } from "@/components/atoms/required-mark";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { fieldMessages } from "@/features/review-templates/components/kpi-field-messages";
import {
  clampToMax,
  maxOf,
  type Indicator,
  type NumberFieldSpec,
} from "@/features/review-templates/services/kpi-goal-template-model";

const CONTROL = "min-h-pms-touch rounded-pms-control";

interface KpiNumberFieldProps {
  indicator: Indicator;
  spec: NumberFieldSpec;
  messages: Readonly<Record<string, string>>;
  onChange: (changes: Partial<Indicator>) => void;
}

/** One number of an indicator: the target or the weight. A typed number above its maximum becomes the maximum. */
export function KpiNumberField({ indicator, spec, messages, onChange }: KpiNumberFieldProps) {
  const { invalidProps, inlineError } = fieldMessages(messages);
  const id = `${indicator.id}-${spec.field}`;
  return (
    <Field>
      <FieldLabel htmlFor={id} className="gap-0 text-pms-label">
        {spec.label}
        <RequiredMark />
      </FieldLabel>
      <Input
        id={id}
        type="number"
        {...invalidProps(id)}
        min={spec.min}
        max={maxOf(spec.field, indicator)}
        step="any"
        required
        value={indicator[spec.field]}
        className={CONTROL}
        onChange={(event) =>
          onChange({ [spec.field]: clampToMax(event.currentTarget.value, maxOf(spec.field, indicator)) })
        }
      />
      {inlineError(id)}
    </Field>
  );
}
