import type { ReactNode } from "react";
import { cn } from "@/design/utils.ts";

export type LabeledValue = {
  label: string;
  value: ReactNode;
  /** Secondary line under the value. */
  hint?: ReactNode;
  tone?: "income" | "expense";
};

/** A key-value grid: secondary facts as labelled values instead of a run-on line. */
export const LabeledValues = ({
  items,
  columns = 2,
  className,
}: {
  items: LabeledValue[];
  columns?: 2 | 3 | 4;
  className?: string;
}) => (
  <dl
    className={cn(
      "grid gap-x-4 gap-y-3",
      columns === 2 && "grid-cols-2",
      columns === 3 && "grid-cols-2 sm:grid-cols-3",
      columns === 4 && "grid-cols-2 md:grid-cols-4",
      className,
    )}
  >
    {items.map((item) => (
      <div key={item.label} className="grid min-w-0 content-start gap-0.5">
        <dt className="text-xs text-muted-foreground">{item.label}</dt>
        <dd
          className={cn(
            "text-base font-semibold break-words",
            item.tone === "income" && "text-income",
            item.tone === "expense" && "text-expense",
          )}
        >
          {item.value}
        </dd>
        {item.hint && <dd className="text-xs text-muted-foreground">{item.hint}</dd>}
      </div>
    ))}
  </dl>
);
