import type { LiabilitySummary } from "@api/liabilities.api.ts";
import { Link } from "@tanstack/react-router";
import { LabeledValues } from "@/design/LabeledValues.tsx";
import { ProgressBar } from "@/design/Meter.tsx";
import { formatMoney } from "@/design/money.ts";
import { StatusBadge } from "@/design/StatusBadge.tsx";
import { Card, CardContent } from "@/design/ui/card.tsx";
import { arrearsValue, bufferValue } from "./bufferValue.ts";
import { formatDay, liabilityKindLabel } from "../finance/format.ts";

export const LiabilityCard = ({ liability }: { liability: LiabilitySummary }) => {
  const { balance } = liability;
  const next = balance.nextInstallment;
  return (
    <Link
      to="/liabilities/$id"
      params={{ id: liability.id }}
      className="block rounded-xl focus-visible:ring-3"
    >
      <Card className="h-full transition-colors hover:bg-muted/40">
        <CardContent className="grid gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate font-semibold">{liability.name}</h3>
              <p className="truncate text-sm text-muted-foreground">{liability.counterpartyName}</p>
            </div>
            <StatusBadge tone={liability.status === "active" ? "outline" : "muted"}>
              {liability.status === "paid_off" ? "Spłacone" : liabilityKindLabel[liability.kind]}
            </StatusBadge>
          </div>
          <div className="grid gap-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm text-muted-foreground">Pozostało do spłaty</span>
              <span className="text-lg font-semibold">{formatMoney(balance.remainingAmount)}</span>
            </div>
            <ProgressBar
              label={`Spłacono ${formatMoney(balance.paidAmount)} z ${formatMoney(liability.totalToRepay)}`}
              value={balance.paidAmount}
              max={liability.totalToRepay}
            />
            <p className="text-xs text-muted-foreground">
              Spłacono {formatMoney(balance.paidAmount)} z {formatMoney(liability.totalToRepay)}
            </p>
          </div>
          <LabeledValues
            items={[
              arrearsValue(balance) ?? bufferValue(balance),
              next
                ? {
                    label: "Następna rata",
                    value: formatMoney(next.leftToPay),
                    hint: `rata ${next.seqNo}, ${formatDay(next.dueDate)}`,
                  }
                : { label: "Następna rata", value: "brak" },
            ]}
          />
        </CardContent>
      </Card>
    </Link>
  );
};
