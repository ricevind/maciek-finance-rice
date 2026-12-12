export type InstallmentInput = {
  seqNo: number;
  dueDate: string;
  /** Required installment (X), minor units. */
  amount: number;
  /** Planned buffer paid with it (Y), minor units. */
  bufferAmount: number;
};

export type PaymentInput = {
  status: "planned" | "confirmed" | "cancelled";
  /** Towards the installments. */
  amount: number;
  /** Into the buffer. */
  bufferAmount: number;
};

export type WithdrawalInput = {
  status: "done" | "cancelled";
  amount: number;
};

export type LiabilityBalance = {
  /** Sum of the schedule; without one, the amount typed on the liability. */
  totalToRepay: number;
  paidAmount: number;
  remainingAmount: number;
  unconfirmedCount: number;
  unconfirmedAmount: number;
  /** Confirmed buffer parts minus withdrawals. */
  buffer: number;
  /** Sum of Y over the schedule. Null without a schedule. */
  plannedBuffer: number | null;
  /** Installments due by today not covered by confirmed payments. Null without a schedule. */
  arrears: number | null;
  nextInstallment: { seqNo: number; dueDate: string; leftToPay: number; bufferAmount: number } | null;
};

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** The liability's buffer: confirmed buffer parts minus withdrawals that were not cancelled. */
export const bufferBalance = (payments: PaymentInput[], withdrawals: WithdrawalInput[]) =>
  sum(payments.filter((payment) => payment.status === "confirmed").map((payment) => payment.bufferAmount)) -
  sum(
    withdrawals.filter((withdrawal) => withdrawal.status === "done").map((withdrawal) => withdrawal.amount),
  );

/**
 * Balance of one liability. Only confirmed payments count. Installment parts pay the
 * schedule in order (a payment above an installment covers the following ones); buffer
 * parts and withdrawals only move the buffer.
 */
export const liabilityBalance = ({
  amount,
  installments,
  payments,
  withdrawals,
  today,
}: {
  /** The amount typed on the liability; used when there is no schedule. */
  amount: number;
  installments: InstallmentInput[];
  payments: PaymentInput[];
  withdrawals: WithdrawalInput[];
  /** `YYYY-MM-DD` */
  today: string;
}): LiabilityBalance => {
  const confirmed = payments.filter((payment) => payment.status === "confirmed");
  const unconfirmed = payments.filter((payment) => payment.status === "planned");
  const paidAmount = sum(confirmed.map((payment) => payment.amount));
  const schedule = [...installments].sort((a, b) => a.seqNo - b.seqNo);
  const hasSchedule = schedule.length > 0;
  const totalToRepay = hasSchedule ? sum(schedule.map((installment) => installment.amount)) : amount;

  let runningTotal = 0;
  let nextInstallment: LiabilityBalance["nextInstallment"] = null;
  for (const installment of schedule) {
    runningTotal += installment.amount;
    if (runningTotal > paidAmount) {
      nextInstallment = {
        seqNo: installment.seqNo,
        dueDate: installment.dueDate,
        leftToPay: Math.min(installment.amount, runningTotal - paidAmount),
        bufferAmount: installment.bufferAmount,
      };
      break;
    }
  }

  const dueByToday = sum(
    schedule.filter((installment) => installment.dueDate <= today).map((installment) => installment.amount),
  );

  return {
    totalToRepay,
    paidAmount,
    remainingAmount: Math.max(totalToRepay - paidAmount, 0),
    unconfirmedCount: unconfirmed.length,
    unconfirmedAmount: sum(unconfirmed.map((payment) => payment.amount + payment.bufferAmount)),
    buffer: bufferBalance(payments, withdrawals),
    plannedBuffer: hasSchedule ? sum(schedule.map((installment) => installment.bufferAmount)) : null,
    arrears: hasSchedule ? Math.max(dueByToday - paidAmount, 0) : null,
    nextInstallment,
  };
};

/**
 * How much of each installment is still to pay once confirmed payments are applied
 * in schedule order. A fully covered installment is locked: its amount cannot change.
 */
export const installmentCoverage = <T extends Pick<InstallmentInput, "seqNo" | "amount">>(
  installments: T[],
  paidAmount: number,
) => {
  let runningTotal = 0;
  return [...installments]
    .sort((a, b) => a.seqNo - b.seqNo)
    .map((installment) => {
      const coveredBefore = Math.min(Math.max(paidAmount - runningTotal, 0), installment.amount);
      runningTotal += installment.amount;
      const leftToPay = installment.amount - coveredBefore;
      return { ...installment, leftToPay, locked: leftToPay === 0 };
    });
};
