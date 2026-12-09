import { addDays, addMonths, todayIso } from "../finance/format.ts";

export type ScheduleValues = {
  dueDate: string;
  amount: number;
  bufferAmount: number;
  principalAmount: number | null;
  interestAmount: number | null;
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

export const generateSchedule = ({
  count,
  firstDate,
  amount,
  bufferAmount,
  dayOfMonth,
}: {
  count: number;
  firstDate: string;
  amount: number;
  bufferAmount: number;
  dayOfMonth: number;
}): ScheduleValues[] =>
  Array.from({ length: count }, (_, index) => ({
    dueDate: index === 0 ? firstDate : addMonths(firstDate, index, dayOfMonth),
    amount,
    bufferAmount,
    principalAmount: null,
    interestAmount: null,
  }));

export const toDraft = (installments: (ScheduleValues & { id: number; locked: boolean })[]): DraftRow[] =>
  installments.map(({ id, locked, dueDate, amount, bufferAmount, principalAmount, interestAmount }) => {
    const values = { dueDate, amount, bufferAmount, principalAmount, interestAmount };
    return { key: String(id), id, locked, ...values, original: values };
  });

const fields: (keyof ScheduleValues)[] = [
  "dueDate",
  "amount",
  "bufferAmount",
  "principalAmount",
  "interestAmount",
];

export const changedFields = (row: DraftRow) =>
  row.original ? fields.filter((field) => row[field] !== row.original![field]) : fields;

export const isChanged = (row: DraftRow) =>
  row.deleted ? row.id !== undefined : !row.original || changedFields(row).length > 0;

export const changeCount = (rows: DraftRow[]) => rows.filter(isChanged).length;

/** Rows to keep, in date order, as the API wants them. */
export const toScheduleInput = (rows: DraftRow[]) =>
  rows
    .filter((row) => !row.deleted)
    .map(({ id, dueDate, amount, bufferAmount, principalAmount, interestAmount }) => ({
      ...(id === undefined ? {} : { id }),
      dueDate,
      amount,
      bufferAmount,
      principalAmount,
      interestAmount,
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
    principalAmount: null,
    interestAmount: null,
  };
};
