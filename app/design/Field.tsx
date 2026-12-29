import { type ComponentProps, type ReactNode, useId, useState } from "react";
import { cn } from "@/design/utils.ts";
import { parseMoney } from "./money.ts";

export const inputClassName =
  "h-11 w-full min-w-0 rounded-lg border border-input bg-transparent px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 aria-invalid:border-destructive dark:bg-input/30";

/** A labelled form control, 44 px tall. */
export const Field = ({
  label,
  hint,
  error,
  className,
  children,
}: {
  label: string;
  hint?: ReactNode;
  error?: string | undefined;
  className?: string;
  children: (id: string) => ReactNode;
}) => {
  const id = useId();
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children(id)}
      {error ? (
        <p className="text-xs text-expense">{error}</p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
};

export const TextField = ({
  label,
  hint,
  error,
  className,
  ...props
}: Omit<ComponentProps<"input">, "id"> & { label: string; hint?: ReactNode; error?: string | undefined }) => (
  <Field label={label} hint={hint} error={error} className={className}>
    {(id) => <input id={id} aria-invalid={error ? true : undefined} className={inputClassName} {...props} />}
  </Field>
);

const toText = (minorUnits: number | null) =>
  minorUnits === null
    ? ""
    : (minorUnits / 100).toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Amount in złoty typed with a comma or dot; reports integer minor units (null when empty or invalid). */
export const MoneyField = ({
  label,
  value,
  onChange,
  hint,
  error,
  required,
  className,
}: {
  label: string;
  value: number | null;
  onChange: (minorUnits: number | null) => void;
  hint?: ReactNode;
  error?: string | undefined;
  required?: boolean;
  className?: string;
}) => {
  const [text, setText] = useState(() => toText(value));
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    // Value changed from outside (e.g. computed gross): show it unless it matches what is typed.
    setLastValue(value);
    if (parseMoney(text) !== value) setText(toText(value));
  }
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(id) => (
        <div className="relative">
          <input
            id={id}
            inputMode="decimal"
            autoComplete="off"
            required={required}
            aria-invalid={error ? true : undefined}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              const parsed = parseMoney(event.target.value);
              setLastValue(parsed);
              onChange(parsed);
            }}
            onBlur={() => setText(toText(parseMoney(text)))}
            className={cn(inputClassName, "pr-10 text-right")}
          />
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
            zł
          </span>
        </div>
      )}
    </Field>
  );
};
