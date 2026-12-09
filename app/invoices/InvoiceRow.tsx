import type { InvoiceRow as Invoice } from "@api/invoices.api.ts";
import { Link } from "@tanstack/react-router";
import { formatMoney } from "@/design/money.ts";
import { StatusBadge } from "@/design/StatusBadge.tsx";
import { daysLateText, formatDate, invoiceStatus } from "../finance/format.ts";

const dateLine = (invoice: Invoice) => {
  if (invoice.displayStatus === "overdue" && invoice.daysLate) return daysLateText(invoice.daysLate);
  if (invoice.displayStatus === "paid") {
    return invoice.daysLate
      ? `zapłacona ${formatDate(invoice.paidOn)}, ${daysLateText(invoice.daysLate)}`
      : `zapłacona ${formatDate(invoice.paidOn)}`;
  }
  if (invoice.displayStatus === "expected") {
    return invoice.expectedDate ? `oczekiwana ${formatDate(invoice.expectedDate)}` : "bez terminu";
  }
  return `termin ${formatDate(invoice.dueDate)}`;
};

export const InvoiceListRow = ({
  invoice,
  search,
}: {
  invoice: Invoice;
  search?: Record<string, string>;
}) => {
  const status = invoiceStatus[invoice.displayStatus];
  return (
    <Link
      to="/invoices/$id"
      params={{ id: invoice.id }}
      search={search}
      className="grid min-h-16 grid-cols-[1fr_auto] items-center gap-x-3 gap-y-0.5 px-3 py-2.5 hover:bg-muted/40"
    >
      <span className="truncate font-medium">{invoice.counterpartyName}</span>
      <span className="text-right font-semibold">{formatMoney(invoice.grossAmount)}</span>
      <span className="grid min-w-0">
        <span className="truncate text-xs text-muted-foreground">{invoice.number ?? "bez numeru"}</span>
        <span
          className={
            invoice.displayStatus === "overdue" ? "text-xs text-expense" : "text-xs text-muted-foreground"
          }
        >
          {dateLine(invoice)}
        </span>
      </span>
      <span className="justify-self-end">
        <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
      </span>
    </Link>
  );
};
