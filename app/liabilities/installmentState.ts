import type { Installment } from "@api/liabilities.api.ts";
import type { StatusTone } from "@/design/StatusBadge.tsx";

export const installmentState = (
  installment: Pick<Installment, "leftToPay" | "amount" | "dueDate" | "locked">,
  today: string,
): { label: string; tone: StatusTone } => {
  if (installment.locked) return { label: "Zapłacona", tone: "positive" };
  if (installment.dueDate < today) return { label: "Po terminie", tone: "negative" };
  if (installment.leftToPay < installment.amount) return { label: "Częściowo", tone: "warning" };
  return { label: "Nadchodząca", tone: "outline" };
};
