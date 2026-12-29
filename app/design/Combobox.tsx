import { PlusIcon } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { cn } from "@/design/utils.ts";

export type ComboboxItem = { id: number; label: string; hint?: string };

export type ComboboxValue = { id: number; label: string } | { name: string } | null;

const normalize = (text: string) =>
  text.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l");

/**
 * Autocomplete over existing items; the last option creates a new one from the
 * typed text (`+ Nowy kontrahent „…”`).
 */
export const Combobox = ({
  label,
  items,
  value,
  onChange,
  createLabel,
  createHint,
  placeholder,
  required,
}: {
  label: string;
  items: ComboboxItem[];
  value: ComboboxValue;
  onChange: (value: ComboboxValue) => void;
  /** Text of the create option for the typed name, e.g. (name) => `Nowy kontrahent „${name}”`. */
  createLabel: (name: string) => string;
  /** Shown under the field while a new item is chosen. */
  createHint?: string;
  placeholder?: string;
  required?: boolean;
}) => {
  const id = useId();
  const [text, setText] = useState(value ? ("label" in value ? value.label : value.name) : "");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const typed = text.trim();
  const matches = useMemo(() => {
    const query = normalize(typed);
    return (query ? items.filter((item) => normalize(item.label).includes(query)) : items).slice(0, 8);
  }, [items, typed]);
  const exact = items.find((item) => normalize(item.label) === normalize(typed));
  const options = [
    ...matches.map((item) => ({ kind: "item" as const, item })),
    ...(typed && !exact ? [{ kind: "create" as const, name: typed }] : []),
  ];

  const choose = (index: number) => {
    const option = options[index];
    if (!option) return;
    if (option.kind === "item") {
      setText(option.item.label);
      onChange({ id: option.item.id, label: option.item.label });
    } else {
      onChange({ name: option.name });
    }
    setOpen(false);
  };

  return (
    <div className="relative grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        autoComplete="off"
        required={required}
        placeholder={placeholder}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
          setActive(0);
          const next = event.target.value.trim();
          const match = items.find((item) => normalize(item.label) === normalize(next));
          onChange(match ? { id: match.id, label: match.label } : next ? { name: next } : null);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
            setActive((index) => Math.min(index + 1, options.length - 1));
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActive((index) => Math.max(index - 1, 0));
          } else if (event.key === "Enter" && open && options.length > 0) {
            event.preventDefault();
            choose(active);
          } else if (event.key === "Escape") {
            setOpen(false);
          }
        }}
        className="h-11 w-full rounded-lg border border-input bg-transparent px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
      />
      {open && options.length > 0 && (
        <ul
          id={`${id}-list`}
          role="listbox"
          className="absolute top-full z-50 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg"
        >
          {options.map((option, index) => (
            <li
              key={option.kind === "item" ? option.item.id : "create"}
              role="option"
              aria-selected={index === active}
              onPointerDown={(event) => {
                event.preventDefault();
                choose(index);
              }}
              className={cn(
                "flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2",
                index === active && "bg-accent text-accent-foreground",
              )}
            >
              {option.kind === "item" ? (
                <>
                  <span className="truncate">{option.item.label}</span>
                  {option.item.hint && (
                    <span className="shrink-0 text-xs text-muted-foreground">{option.item.hint}</span>
                  )}
                </>
              ) : (
                <span className="flex items-center gap-2 font-medium">
                  <PlusIcon className="size-4" aria-hidden />
                  {createLabel(option.name)}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {createHint && value && "name" in value && (
        <p className="text-xs text-muted-foreground">{createHint}</p>
      )}
    </div>
  );
};
