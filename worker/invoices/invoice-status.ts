import { daysBetween } from "../finance/dates.ts";

export type InvoiceDisplayStatus = "expected" | "issued" | "overdue" | "paid" | "cancelled";

/** Overdue is computed: an issued invoice past its due date. */
export const invoiceDisplay = (
  invoice: {
    status: "expected" | "issued" | "paid" | "cancelled";
    dueDate: string | null;
    paidOn: string | null;
  },
  today: string,
): { displayStatus: InvoiceDisplayStatus; daysLate: number | null } => {
  const { status, dueDate, paidOn } = invoice;
  if (status === "issued" && dueDate && dueDate < today) {
    return { displayStatus: "overdue", daysLate: daysBetween(dueDate, today) };
  }
  if (status === "paid" && dueDate && paidOn && paidOn > dueDate) {
    return { displayStatus: "paid", daysLate: daysBetween(dueDate, paidOn) };
  }
  return { displayStatus: status, daysLate: null };
};
