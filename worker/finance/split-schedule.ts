import { addMonths } from "./dates.ts";

/**
 * The schedule a new liability starts with: `amount` split into `count` monthly
 * installments of `floor(amount / count)`, the remainder on the last one, so the
 * schedule sums to `amount` exactly. Installment N is due N−1 months after the
 * first, on the first one's day of month (clamped to the month's last day).
 * Mirrored for the form preview in `app/liabilities/scheduleDraft.ts`.
 */
export const splitSchedule = ({
  amount,
  count,
  firstDueDate,
  bufferAmount,
}: {
  amount: number;
  count: number;
  firstDueDate: string;
  bufferAmount: number;
}) => {
  const base = Math.floor(amount / count);
  return Array.from({ length: count }, (_, index) => ({
    seqNo: index + 1,
    dueDate: addMonths(firstDueDate, index),
    amount: index === count - 1 ? amount - base * (count - 1) : base,
    bufferAmount,
  }));
};
