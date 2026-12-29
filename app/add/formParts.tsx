import type { ReactNode } from "react";
import { Field, inputClassName } from "@/design/Field.tsx";

export type FormProps = {
  formId: string;
  onPending: (pending: boolean) => void;
  onDone: () => void;
};

export const DateField = ({
  label,
  value,
  onChange,
  required,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  hint?: ReactNode;
}) => (
  <Field label={label} hint={hint}>
    {(id) => (
      <input
        id={id}
        type="date"
        required={required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={inputClassName}
      />
    )}
  </Field>
);

export const SelectField = <T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) => (
  <Field label={label}>
    {(id) => (
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
        className={inputClassName}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    )}
  </Field>
);
