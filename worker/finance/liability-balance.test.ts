import { describe, expect, it } from "vitest";
import {
  installmentCoverage,
  liabilityBalance,
  type InstallmentInput,
  type PaymentInput,
} from "./liability-balance.ts";

const monthly = (count: number, amount: number, bufferAmount = 0): InstallmentInput[] =>
  Array.from({ length: count }, (_, index) => ({
    seqNo: index + 1,
    dueDate: `2026-${String(index + 1).padStart(2, "0")}-10`,
    amount,
    bufferAmount,
  }));

const confirmed = (amount: number, bufferAmount = 0): PaymentInput => ({
  status: "confirmed",
  amount,
  bufferAmount,
});

describe("liabilityBalance", () => {
  it("keeps the buffer apart from the installments", () => {
    const balance = liabilityBalance({
      amount: 12_000_00,
      installments: monthly(12, 1_000_00, 300_00),
      payments: [...Array.from({ length: 5 }, () => confirmed(1_000_00, 300_00)), confirmed(1_000_00)],
      withdrawals: [
        { status: "done", amount: 200_00 },
        { status: "cancelled", amount: 1_000_00 },
      ],
      today: "2026-06-15",
    });

    expect(balance).toMatchObject({
      totalToRepay: 12_000_00,
      paidAmount: 6_000_00,
      remainingAmount: 6_000_00,
      buffer: 1_300_00,
      plannedBuffer: 3_600_00,
      arrears: 0,
      nextInstallment: { seqNo: 7, dueDate: "2026-07-10", leftToPay: 1_000_00, bufferAmount: 300_00 },
    });
  });

  it("covers following installments with an installment overpayment, not the buffer", () => {
    const balance = liabilityBalance({
      amount: 3_000_00,
      installments: monthly(3, 1_000_00),
      payments: [confirmed(1_500_00)],
      withdrawals: [],
      today: "2026-01-15",
    });

    expect(balance).toMatchObject({
      buffer: 0,
      arrears: 0,
      nextInstallment: { seqNo: 2, leftToPay: 500_00 },
    });
  });

  it("counts only confirmed payments and reports the rest as unconfirmed", () => {
    const balance = liabilityBalance({
      amount: 3_000_00,
      installments: monthly(3, 1_000_00),
      payments: [
        confirmed(1_000_00),
        { status: "planned", amount: 1_000_00, bufferAmount: 100_00 },
        { status: "cancelled", amount: 5_00, bufferAmount: 5_00 },
      ],
      withdrawals: [],
      today: "2026-02-15",
    });

    expect(balance).toMatchObject({
      paidAmount: 1_000_00,
      buffer: 0,
      arrears: 1_000_00,
      unconfirmedCount: 1,
      unconfirmedAmount: 1_100_00,
      nextInstallment: { seqNo: 2, leftToPay: 1_000_00 },
    });
  });

  it("works without a schedule", () => {
    const balance = liabilityBalance({
      amount: 5_000_00,
      installments: [],
      payments: [confirmed(1_000_00, 50_00)],
      withdrawals: [],
      today: "2026-07-01",
    });

    expect(balance).toMatchObject({
      totalToRepay: 5_000_00,
      paidAmount: 1_000_00,
      remainingAmount: 4_000_00,
      buffer: 50_00,
      plannedBuffer: null,
      arrears: null,
      nextInstallment: null,
    });
  });

  it("uses the schedule's sum, not the typed amount, once there is a schedule", () => {
    const balance = liabilityBalance({
      amount: 2_000_00,
      installments: monthly(2, 1_200_00),
      payments: [confirmed(2_400_00)],
      withdrawals: [],
      today: "2026-01-15",
    });

    expect(balance).toMatchObject({ totalToRepay: 2_400_00, remainingAmount: 0, nextInstallment: null });
  });
});

describe("installmentCoverage", () => {
  it("applies payments in schedule order and locks covered installments", () => {
    const coverage = installmentCoverage(monthly(3, 1_000_00), 1_500_00);

    expect(coverage.map(({ leftToPay, locked }) => ({ leftToPay, locked }))).toEqual([
      { leftToPay: 0, locked: true },
      { leftToPay: 500_00, locked: false },
      { leftToPay: 1_000_00, locked: false },
    ]);
  });
});
