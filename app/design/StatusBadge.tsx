import { cn } from "@/design/utils.ts";

export type StatusTone = "positive" | "negative" | "warning" | "neutral" | "outline" | "muted";

const toneClasses: Record<StatusTone, string> = {
  positive: "bg-income/15 text-income",
  negative: "bg-expense/15 text-expense",
  warning: "bg-chart-3/20 text-foreground",
  neutral: "bg-secondary text-secondary-foreground",
  outline: "border border-border text-foreground",
  muted: "bg-muted text-muted-foreground line-through",
};

/** Status is always a word; colour only reinforces it. */
export const StatusBadge = ({ tone, children }: { tone: StatusTone; children: string }) => (
  <span
    className={cn(
      "inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-medium whitespace-nowrap",
      toneClasses[tone],
    )}
  >
    {children}
  </span>
);
