import { describe, expect, it } from "vitest";
import { diffSchedule, type ExistingInstallment, LockedInstallmentError } from "./schedule.ts";

const installment = (id: number, seqNo: number, locked = false): ExistingInstallment => ({
  id,
  seqNo,
  dueDate: `2026-0${seqNo}-10`,
  amount: 1_000_00,
  bufferAmount: 0,
  principalAmount: null,
  interestAmount: null,
  locked,
});

describe("diffSchedule", () => {
  it("numbers rows by due date and only touches changed rows", () => {
    const existing = [installment(1, 1), installment(2, 2), installment(3, 3)];
    const diff = diffSchedule(existing, [
      { id: 1, dueDate: "2026-01-10", amount: 1_000_00, bufferAmount: 0 },
      { id: 3, dueDate: "2026-03-10", amount: 1_200_00, bufferAmount: 0 },
      { dueDate: "2026-04-10", amount: 1_000_00, bufferAmount: 0 },
    ]);

    expect(diff.deletes).toEqual([2]);
    expect(diff.updates).toEqual([
      expect.objectContaining({
        id: 3,
        seqNo: 2,
        seqChanged: true,
        values: expect.objectContaining({ amount: 1_200_00 }),
      }),
    ]);
    expect(diff.inserts).toEqual([expect.objectContaining({ seqNo: 3, dueDate: "2026-04-10" })]);
  });

  it("refuses to change the amount of a paid installment or remove it", () => {
    const existing = [installment(1, 1, true), installment(2, 2)];
    expect(() =>
      diffSchedule(existing, [
        { id: 1, dueDate: "2026-01-10", amount: 900_00, bufferAmount: 0 },
        { id: 2, dueDate: "2026-02-10", amount: 1_000_00, bufferAmount: 0 },
      ]),
    ).toThrow(LockedInstallmentError);
    expect(() =>
      diffSchedule(existing, [{ id: 2, dueDate: "2026-02-10", amount: 1_000_00, bufferAmount: 0 }]),
    ).toThrow(LockedInstallmentError);
  });

  it("lets a paid installment keep its amount while its buffer changes", () => {
    const diff = diffSchedule(
      [installment(1, 1, true)],
      [{ id: 1, dueDate: "2026-01-10", amount: 1_000_00, bufferAmount: 200_00 }],
    );
    expect(diff.updates).toHaveLength(1);
  });
});
