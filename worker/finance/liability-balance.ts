export type InstallmentInput = {
  seqNo: number;
  dueDate: string;
  /** Required installment (X), minor units. */
  amount: number;
  /** Planned extra on top of the installment (Y), minor units. */
  bufferAmount: number;
};

export type PaymentInput = {
  status: "planned" | "confirmed" | "cancelled";
  amount: number;
};

export type LiabilityBalance = {
  paidAmount: number;
  remainingAmount: number;
  unconfirmedCount: number;
  unconfirmedAmount: number;
  /** Confirmed payments minus installments due by today; negative is arrears. Null without a schedule. */
  buffer: number | null;
  plannedBuffer: number | null;
  nextInstallment: { seqNo: number; dueDate: string; leftToPay: number } | null;
};

/**
 * Balance of one liability. Only confirmed payments count; payments above an
 * installment build a buffer that covers the following installments.
 */
export const liabilityBalance = ({
  totalToRepay,
  installments,
  payments,
  today,
}: {
  totalToRepay: number;
  installments: InstallmentInput[];
  payments: PaymentInput[];
  /** `YYYY-MM-DD` */
  today: string;
}): LiabilityBalance => {
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  const confirmed = payments.filter((payment) => payment.status === "confirmed");
  const unconfirmed = payments.filter((payment) => payment.status === "planned");
  const paidAmount = sum(confirmed.map((payment) => payment.amount));
  const schedule = [...installments].sort((a, b) => a.seqNo - b.seqNo);
  const hasSchedule = schedule.length > 0;

  let runningTotal = 0;
  let nextInstallment: LiabilityBalance["nextInstallment"] = null;
  for (const installment of schedule) {
    runningTotal += installment.amount;
    if (runningTotal > paidAmount) {
      nextInstallment = {
        seqNo: installment.seqNo,
        dueDate: installment.dueDate,
        leftToPay: Math.min(installment.amount, runningTotal - paidAmount),
      };
      break;
    }
  }

  const dueByToday = sum(
    schedule.filter((installment) => installment.dueDate <= today).map((installment) => installment.amount),
  );

  return {
    paidAmount,
    remainingAmount: totalToRepay - paidAmount,
    unconfirmedCount: unconfirmed.length,
    unconfirmedAmount: sum(unconfirmed.map((payment) => payment.amount)),
    buffer: hasSchedule ? paidAmount - dueByToday : null,
    plannedBuffer: hasSchedule ? sum(schedule.map((installment) => installment.bufferAmount)) : null,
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
