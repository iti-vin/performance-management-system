import { useId } from "react";

import { RequiredMark } from "@/components/atoms/required-mark";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface FormSelectProps<Value extends string> {
  /** Set it when an error summary must link to this control. */
  id?: string;
  label: string;
  value: Value | null;
  options: readonly { value: Value; label: string }[];
  onChange: (value: Value) => void;
  placeholder?: string;
  description?: string;
  /** Inline error message. Also marks the control invalid. */
  error?: string;
  required?: boolean;
  disabled?: boolean;
}

export function FormSelect<Value extends string>({
  id: idProp,
  label,
  value,
  options,
  onChange,
  placeholder = "Select an option",
  description,
  error,
  required,
  disabled,
}: FormSelectProps<Value>) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  const describedBy =
    [description && descriptionId, error && errorId]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <Field className="min-w-0" data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id} className="text-pms-label">
        {label}
        {required && <RequiredMark />}
      </FieldLabel>
      <Select<Value>
        value={value}
        disabled={disabled}
        required={required}
        onValueChange={(next) => {
          if (next !== null) onChange(next);
        }}
      >
        <SelectTrigger
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className="min-h-pms-touch w-full min-w-0 rounded-pms-control"
        >
          <SelectValue placeholder={placeholder}>
            {options.find((option) => option.value === value)?.label}
          </SelectValue>
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {description && (
        <FieldDescription id={descriptionId}>{description}</FieldDescription>
      )}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </Field>
  );
}
