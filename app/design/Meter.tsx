import { cn } from "@/design/utils.ts";

export type MeterSegment = { label: string; value: number; className: string };

/** One horizontal bar split into labelled segments (e.g. received, on time, overdue). */
export const StackedBar = ({ label, segments }: { label: string; segments: MeterSegment[] }) => {
  const total = segments.reduce((sum, segment) => sum + Math.max(segment.value, 0), 0);
  return (
    <div role="img" aria-label={label} className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted">
      {total > 0 &&
        segments.map((segment) => (
          <div
            key={segment.label}
            className={cn("h-full", segment.className)}
            style={{ width: `${(Math.max(segment.value, 0) / total) * 100}%` }}
          />
        ))}
    </div>
  );
};

/** Progress from 0 to `max`. */
export const ProgressBar = ({
  label,
  value,
  max,
  className = "bg-income",
}: {
  label: string;
  value: number;
  max: number;
  className?: string;
}) => {
  const ratio = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(ratio * 100)}
      className="h-2 w-full overflow-hidden rounded-full bg-muted"
    >
      <div className={cn("h-full rounded-full", className)} style={{ width: `${ratio * 100}%` }} />
    </div>
  );
};
