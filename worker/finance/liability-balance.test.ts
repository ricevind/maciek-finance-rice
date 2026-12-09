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

const confirmed = (amount: number): PaymentInput => ({ status: "confirmed", amount });

describe("liabilityBalance", () => {
  it("builds a buffer from payments above the installment", () => {
    const balance = liabilityBalance({
      totalToRepay: 12_000_00,
      installments: monthly(12, 1_000_00, 300_00),
      payments: Array.from({ length: 7 }, () => confirmed(1_300_00)),
      today: "2026-06-15",
    });

    expect(balance).toMatchObject({
      paidAmount: 9_100_00,
      remainingAmount: 2_900_00,
      buffer: 3_100_00,
      plannedBuffer: 3_600_00,
      nextInstallment: { seqNo: 10, dueDate: "2026-10-10", leftToPay: 900_00 },
    });
  });

  it("counts only confirmed payments and reports the rest as unconfirmed", () => {
    const balance = liabilityBalance({
      totalToRepay: 3_000_00,
      installments: monthly(3, 1_000_00),
      payments: [
        confirmed(1_000_00),
        { status: "planned", amount: 1_000_00 },
        { status: "cancelled", amount: 5_00 },
      ],
      today: "2026-02-15",
    });

    expect(balance).toMatchObject({
      paidAmount: 1_000_00,
      buffer: -1_000_00,
      unconfirmedCount: 1,
      unconfirmedAmount: 1_000_00,
      nextInstallment: { seqNo: 2, leftToPay: 1_000_00 },
    });
  });

  it("works without a schedule", () => {
    const balance = liabilityBalance({
      totalToRepay: 5_000_00,
      installments: [],
      payments: [confirmed(1_000_00)],
      today: "2026-07-01",
    });

    expect(balance).toMatchObject({
      paidAmount: 1_000_00,
      remainingAmount: 4_000_00,
      buffer: null,
      plannedBuffer: null,
      nextInstallment: null,
    });
  });

  it("has no next installment once the schedule is covered", () => {
    const balance = liabilityBalance({
      totalToRepay: 2_000_00,
      installments: monthly(2, 1_000_00),
      payments: [confirmed(2_500_00)],
      today: "2026-01-15",
    });

    expect(balance.nextInstallment).toBeNull();
    expect(balance.buffer).toBe(1_500_00);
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
