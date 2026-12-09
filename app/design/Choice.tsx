import { cn } from "@/design/utils.ts";

type Option<T extends string> = { value: T; label: string };

/** Segmented control: one choice of a few, each a 44 px target. */
export const SegmentedControl = <T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}) => (
  <div role="radiogroup" aria-label={label} className="flex w-full rounded-lg bg-muted p-1">
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        role="radio"
        aria-checked={option.value === value}
        onClick={() => onChange(option.value)}
        className={cn(
          "h-10 flex-1 rounded-md px-2 text-sm font-medium text-muted-foreground transition-colors",
          option.value === value && "bg-background text-foreground shadow-sm",
        )}
      >
        {option.label}
      </button>
    ))}
  </div>
);

/** Filter chips that scroll sideways on a phone. */
export const ChipGroup = <T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}) => (
  <div
    role="radiogroup"
    aria-label={label}
    className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0"
  >
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        role="radio"
        aria-checked={option.value === value}
        onClick={() => onChange(option.value)}
        className={cn(
          "h-11 shrink-0 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors",
          option.value === value
            ? "border-primary bg-primary text-primary-foreground"
            : "border-border bg-background text-foreground",
        )}
      >
        {option.label}
      </button>
    ))}
  </div>
);
