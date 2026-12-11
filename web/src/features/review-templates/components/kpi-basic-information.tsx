import { RequiredMark } from "@/components/atoms/required-mark";
import { DefinitionGrid } from "@/components/molecules/definition-grid";
import { FormSelect } from "@/components/molecules/form-select";
import { Field, FieldLabel, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { fieldMessages } from "@/features/review-templates/components/kpi-field-messages";
import type { KpiGoalTemplate } from "@/features/review-templates/services/kpi-goal-template-model";
import { DESCRIPTION_ID, POSITION_ID } from "@/features/review-templates/services/kpi-template-errors";

const CONTROL = "min-h-pms-touch rounded-pms-control";
/* The card of the design, with the accent along its top. */
const CARD = "min-w-0 gap-4 rounded-pms-card border border-t-4 border-border border-t-(color:--pms-button) bg-card p-4 sm:p-5";

interface KpiBasicInformationProps {
  template: KpiGoalTemplate;
  positions: readonly { value: string; label: string }[];
  isPreview: boolean;
  messages: Readonly<Record<string, string>>;
  onChange: (changes: Partial<KpiGoalTemplate>) => void;
}

/** The name, description, and position of the template: a form, or the same as text in the preview. */
export function KpiBasicInformation({ template, positions, isPreview, messages, onChange }: KpiBasicInformationProps) {
  const { invalidProps, inlineError } = fieldMessages(messages);
  const heading = (
    <h2 id="basic-information-heading" className="text-pms-section-title">
      Basic Information
    </h2>
  );

  if (isPreview) {
    return (
      <section aria-labelledby="basic-information-heading" className={`grid ${CARD}`}>
        {heading}
        <DefinitionGrid
          columns={1}
          items={[
            { label: "Template Name", value: template.name || null },
            { label: "Description", value: template.description || null },
            { label: "Applicable Position", value: positions.find((item) => item.value === template.position)?.label },
          ]}
        />
      </section>
    );
  }

  return (
    <FieldSet aria-labelledby="basic-information-heading" className={CARD}>
      {heading}
      <Field>
        <FieldLabel htmlFor="template-name" className="gap-0 text-pms-label">
          Template Name
          <RequiredMark />
        </FieldLabel>
        <Input
          id="template-name"
          {...invalidProps("template-name")}
          required
          maxLength={120}
          placeholder="Enter template name"
          value={template.name}
          className={CONTROL}
          onChange={(event) => onChange({ name: event.currentTarget.value })}
        />
        {inlineError("template-name")}
      </Field>
      <Field>
        <FieldLabel htmlFor={DESCRIPTION_ID} className="gap-0 text-pms-label">
          Description
          <RequiredMark />
        </FieldLabel>
        <Textarea
          id={DESCRIPTION_ID}
          {...invalidProps(DESCRIPTION_ID)}
          required
          maxLength={2000}
          placeholder="Enter description"
          value={template.description}
          onChange={(event) => onChange({ description: event.currentTarget.value })}
        />
        {inlineError(DESCRIPTION_ID)}
      </Field>
      <FormSelect
        id={POSITION_ID}
        error={messages[POSITION_ID]}
        label="Applicable Position"
        placeholder="Select position"
        required
        value={template.position || null}
        options={positions}
        onChange={(position) => onChange({ position })}
      />
    </FieldSet>
  );
}
