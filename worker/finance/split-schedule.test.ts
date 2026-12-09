import { describe, expect, it } from "vitest";
import { splitSchedule } from "./split-schedule.ts";

describe("splitSchedule", () => {
  it("puts the remainder on the last installment", () => {
    const rows = splitSchedule({ amount: 1_000_00, count: 3, firstDueDate: "2027-01-10", bufferAmount: 0 });

    expect(rows.map((row) => row.amount)).toEqual([333_33, 333_33, 333_34]);
    expect(rows.reduce((total, row) => total + row.amount, 0)).toBe(1_000_00);
  });

  it("keeps the first day of month, clamped to the month's end", () => {
    const rows = splitSchedule({ amount: 4_00, count: 4, firstDueDate: "2027-01-31", bufferAmount: 50 });

    expect(rows.map((row) => row.dueDate)).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
    expect(rows.map((row) => row.seqNo)).toEqual([1, 2, 3, 4]);
    expect(rows.every((row) => row.bufferAmount === 50)).toBe(true);
  });

  it("allows one installment", () => {
    expect(splitSchedule({ amount: 5_00, count: 1, firstDueDate: "2027-01-10", bufferAmount: 0 })).toEqual([
      { seqNo: 1, dueDate: "2027-01-10", amount: 5_00, bufferAmount: 0 },
    ]);
  });
});
