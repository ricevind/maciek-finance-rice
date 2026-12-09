import type { LiabilitySummary } from "@api/liabilities.api.ts";
import type { LabeledValue } from "@/design/LabeledValues.tsx";
import { formatMoney } from "@/design/money.ts";

type Balance = Pick<LiabilitySummary["balance"], "buffer" | "plannedBuffer" | "arrears">;

/** The buffer pot, with the planned buffer under it when there is a schedule. */
export const bufferValue = ({ buffer, plannedBuffer }: Balance): LabeledValue => ({
  label: "Bufor",
  value: formatMoney(buffer),
  ...(buffer > 0 ? { tone: "income" as const } : {}),
  ...(plannedBuffer ? { hint: `planowany ${formatMoney(plannedBuffer)}` } : {}),
});

/** Installments due by today and not paid; only when there are any. */
export const arrearsValue = ({ arrears }: Balance): LabeledValue | null =>
  arrears ? { label: "Zaległość", value: formatMoney(arrears), tone: "expense" } : null;
