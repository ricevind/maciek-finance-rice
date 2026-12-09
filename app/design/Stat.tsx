import type { ReactNode } from "react";
import { Card, CardContent } from "@/design/ui/card.tsx";
import { cn } from "@/design/utils.ts";

type StatProps = {
  label: string;
  value: string;
  change?: { text: string; direction: "up" | "down" };
  trend?: ReactNode;
};

export const Stat = ({ label, value, change, trend }: StatProps) => (
  <Card>
    <CardContent className="flex items-end justify-between gap-4">
      <div className="grid gap-1">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-semibold tracking-tight">{value}</p>
        {change && (
          <p
            className={cn("text-xs font-medium", change.direction === "up" ? "text-income" : "text-expense")}
          >
            {change.text}
          </p>
        )}
      </div>
      {trend}
    </CardContent>
  </Card>
);
