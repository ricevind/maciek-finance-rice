import { addDays, addMonths, todayIso } from "../finance/format.ts";

export type ScheduleValues = {
  dueDate: string;
  amount: number;
  bufferAmount: number;
};

export type DraftRow = ScheduleValues & {
  /** Stable key for React; the installment id for saved rows. */
  key: string;
  id?: number;
  locked: boolean;
  /** Saved values, absent for new rows. */
  original?: ScheduleValues;
  deleted?: boolean;
};

/**
 * `total` split into `count` monthly installments: `floor(total / count)` each, the
 * remainder on the last one. Installment N is due N−1 months after the first, on its
 * day of month. Mirrors `worker/finance/split-schedule.ts`, which the API uses.
 */
export const splitSchedule = ({
  total,
  count,
  firstDate,
  bufferAmount,
}: {
  total: number;
  count: number;
  firstDate: string;
  bufferAmount: number;
}): ScheduleValues[] => {
  const base = Math.floor(total / count);
  return Array.from({ length: count }, (_, index) => ({
    dueDate: addMonths(firstDate, index),
    amount: index === count - 1 ? total - base * (count - 1) : base,
    bufferAmount,
  }));
};

export const toDraft = (installments: (ScheduleValues & { id: number; locked: boolean })[]): DraftRow[] =>
  installments.map(({ id, locked, dueDate, amount, bufferAmount }) => {
    const values = { dueDate, amount, bufferAmount };
    return { key: String(id), id, locked, ...values, original: values };
  });

const fields: (keyof ScheduleValues)[] = ["dueDate", "amount", "bufferAmount"];

export const changedFields = (row: DraftRow) =>
  row.original ? fields.filter((field) => row[field] !== row.original![field]) : fields;

export const isChanged = (row: DraftRow) =>
  row.deleted ? row.id !== undefined : !row.original || changedFields(row).length > 0;

export const changeCount = (rows: DraftRow[]) => rows.filter(isChanged).length;

/** Rows to keep, in date order, as the API wants them. */
export const toScheduleInput = (rows: DraftRow[]) =>
  rows
    .filter((row) => !row.deleted)
    .map(({ id, dueDate, amount, bufferAmount }) => ({
      ...(id === undefined ? {} : { id }),
      dueDate,
      amount,
      bufferAmount,
    }));

export const summarize = (rows: (ScheduleValues & { deleted?: boolean })[]) => {
  const kept = rows.filter((row) => !row.deleted);
  return {
    count: kept.length,
    total: kept.reduce((sum, row) => sum + row.amount, 0),
    buffer: kept.reduce((sum, row) => sum + row.bufferAmount, 0),
    lastDate: kept.reduce<string | null>(
      (last, row) => (last === null || row.dueDate > last ? row.dueDate : last),
      null,
    ),
  };
};

export const originalSummary = (rows: DraftRow[]) =>
  summarize(rows.filter((row) => row.original).map((row) => row.original!));

/** Set the amount, but never on a locked row. */
export const withAmount = (row: DraftRow, amount: number): DraftRow =>
  row.locked ? row : { ...row, amount };

export const shiftDates = (row: DraftRow, days: number): DraftRow => ({
  ...row,
  dueDate: addDays(row.dueDate, days),
});

export const setDayOfMonth = (row: DraftRow, day: number): DraftRow => ({
  ...row,
  dueDate: addMonths(row.dueDate, 0, day),
});

/** Sorted by due date, keeping deleted rows in place. */
export const sortRows = (rows: DraftRow[]) => [...rows].sort((a, b) => a.dueDate.localeCompare(b.dueDate));

let newKey = 0;
export const newRowAfter = (rows: DraftRow[]): DraftRow => {
  const kept = rows.filter((row) => !row.deleted);
  const last = kept.at(-1);
  return {
    key: `new-${++newKey}`,
    locked: false,
    dueDate: last ? addMonths(last.dueDate, 1) : addDays(todayIso(), 30),
    amount: last?.amount ?? 0,
    bufferAmount: last?.bufferAmount ?? 0,
  };
};
