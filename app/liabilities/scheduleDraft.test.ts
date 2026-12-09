import { describe, expect, it } from "vitest";
import {
  changeCount,
  generateSchedule,
  setDayOfMonth,
  summarize,
  toDraft,
  toScheduleInput,
  withAmount,
} from "./scheduleDraft.ts";

const saved = toDraft([
  {
    id: 1,
    locked: true,
    dueDate: "2026-01-10",
    amount: 100_00,
    bufferAmount: 0,
    principalAmount: null,
    interestAmount: null,
  },
  {
    id: 2,
    locked: false,
    dueDate: "2026-02-10",
    amount: 100_00,
    bufferAmount: 0,
    principalAmount: null,
    interestAmount: null,
  },
]);

describe("schedule draft", () => {
  it("generates monthly rows on a day of month", () => {
    const rows = generateSchedule({
      count: 3,
      firstDate: "2026-01-31",
      amount: 500_00,
      bufferAmount: 50_00,
      dayOfMonth: 31,
    });
    expect(rows.map((row) => row.dueDate)).toEqual(["2026-01-31", "2026-02-28", "2026-03-31"]);
    expect(summarize(rows)).toMatchObject({
      count: 3,
      total: 1_500_00,
      buffer: 150_00,
      lastDate: "2026-03-31",
    });
  });

  it("never changes a locked row's amount and counts changes", () => {
    const rows = saved.map((row) => withAmount(row, 200_00));
    expect(rows.map((row) => row.amount)).toEqual([100_00, 200_00]);
    expect(changeCount(rows)).toBe(1);
    expect(changeCount([saved[0]!, { ...saved[1]!, deleted: true }])).toBe(1);
  });

  it("sets the day of month within the same month", () => {
    expect(setDayOfMonth(saved[1]!, 31).dueDate).toBe("2026-02-28");
  });

  it("drops deleted rows from the payload and keeps ids", () => {
    expect(toScheduleInput([saved[0]!, { ...saved[1]!, deleted: true }])).toEqual([
      expect.objectContaining({ id: 1, amount: 100_00 }),
    ]);
  });
});
