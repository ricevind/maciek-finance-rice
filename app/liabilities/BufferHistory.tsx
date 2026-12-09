import type { Payment, Withdrawal } from "@api/liabilities.api.ts";
import { XIcon } from "lucide-react";
import { EmptyState } from "@/design/EmptyState.tsx";
import { formatMoney } from "@/design/money.ts";
import { StatusBadge } from "@/design/StatusBadge.tsx";
import { Button } from "@/design/ui/button.tsx";
import { Card } from "@/design/ui/card.tsx";
import { formatDate } from "../finance/format.ts";

type Entry =
  | { kind: "deposit"; key: string; date: string; amount: number }
  | { kind: "withdrawal"; key: string; date: string; amount: number; withdrawal: Withdrawal };

/** Buffer deposits (confirmed payments' buffer parts) and withdrawals, newest first. */
export const BufferHistory = ({
  payments,
  withdrawals,
  cancelPending,
  onCancelWithdrawal,
}: {
  payments: Payment[];
  withdrawals: Withdrawal[];
  cancelPending: boolean;
  onCancelWithdrawal: (withdrawalId: number) => void;
}) => {
  const entries: Entry[] = [
    ...payments
      .filter((payment) => payment.status === "confirmed" && payment.bufferAmount > 0)
      .map((payment) => ({
        kind: "deposit" as const,
        key: `p${payment.id}`,
        date: payment.paidOn,
        amount: payment.bufferAmount,
      })),
    ...withdrawals.map((withdrawal) => ({
      kind: "withdrawal" as const,
      key: `w${withdrawal.id}`,
      date: withdrawal.withdrawnOn,
      amount: withdrawal.amount,
      withdrawal,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.key.localeCompare(a.key));

  if (entries.length === 0)
    return (
      <EmptyState
        title="Bufor jest pusty"
        description="Zaznacz „Wpłacono też bufor” przy wpłacie albo potwierdzeniu raty."
      />
    );

  return (
    <Card size="sm" className="py-0">
      <ul className="divide-y">
        {entries.map((entry) => {
          const cancelled = entry.kind === "withdrawal" && entry.withdrawal.status === "cancelled";
          return (
            <li key={entry.key} className="flex items-center gap-2 px-3 py-2.5">
              <div className="grid flex-1 grid-cols-[1fr_auto] items-center gap-x-3">
                <span
                  className={
                    cancelled
                      ? "font-semibold text-muted-foreground line-through"
                      : entry.kind === "deposit"
                        ? "font-semibold text-income"
                        : "font-semibold"
                  }
                >
                  {entry.kind === "deposit" ? "+" : "−"}
                  {formatMoney(entry.amount)}
                </span>
                <StatusBadge tone={cancelled ? "muted" : entry.kind === "deposit" ? "positive" : "outline"}>
                  {entry.kind === "deposit" ? "Wpłata" : cancelled ? "Anulowana" : "Wypłata"}
                </StatusBadge>
                <span className="text-xs text-muted-foreground">{formatDate(entry.date)}</span>
                {entry.kind === "withdrawal" && entry.withdrawal.note && (
                  <span className="col-start-1 text-xs text-muted-foreground">{entry.withdrawal.note}</span>
                )}
              </div>
              {entry.kind === "withdrawal" && !cancelled ? (
                <Button
                  variant="ghost"
                  size="icon-touch"
                  aria-label="Anuluj wypłatę"
                  disabled={cancelPending}
                  onClick={() => onCancelWithdrawal(entry.withdrawal.id)}
                >
                  <XIcon aria-hidden />
                </Button>
              ) : (
                <span className="size-11 shrink-0" aria-hidden />
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
};
