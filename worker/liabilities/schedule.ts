export type ScheduleRowInput = {
  id?: number | undefined;
  dueDate: string;
  amount: number;
  bufferAmount: number;
  principalAmount?: number | null | undefined;
  interestAmount?: number | null | undefined;
};

export type ExistingInstallment = {
  id: number;
  seqNo: number;
  dueDate: string;
  amount: number;
  bufferAmount: number;
  principalAmount: number | null;
  interestAmount: number | null;
  locked: boolean;
};

export type ScheduleDiff = {
  deletes: number[];
  updates: {
    id: number;
    seqNo: number;
    seqChanged: boolean;
    values: Omit<ExistingInstallment, "id" | "locked">;
  }[];
  inserts: Omit<ExistingInstallment, "id" | "locked">[];
};

export class LockedInstallmentError extends Error {}

/**
 * Turns the edited schedule into deletes, updates and inserts. Rows are numbered by
 * due date (ties keep their order). An installment covered by confirmed payments
 * may move in time but cannot be removed or change its amount.
 */
export const diffSchedule = (existing: ExistingInstallment[], desired: ScheduleRowInput[]): ScheduleDiff => {
  const byId = new Map(existing.map((installment) => [installment.id, installment]));
  const ordered = desired
    .map((row, index) => ({ row, index }))
    .sort((a, b) => a.row.dueDate.localeCompare(b.row.dueDate) || a.index - b.index)
    .map(({ row }, index) => ({ ...row, seqNo: index + 1 }));

  const keptIds = new Set<number>();
  const diff: ScheduleDiff = { deletes: [], updates: [], inserts: [] };
  for (const row of ordered) {
    const values = {
      seqNo: row.seqNo,
      dueDate: row.dueDate,
      amount: row.amount,
      bufferAmount: row.bufferAmount,
      principalAmount: row.principalAmount ?? null,
      interestAmount: row.interestAmount ?? null,
    };
    const current = row.id === undefined ? undefined : byId.get(row.id);
    if (!current) {
      diff.inserts.push(values);
      continue;
    }
    keptIds.add(current.id);
    if (current.locked && current.amount !== row.amount) {
      throw new LockedInstallmentError(`Installment ${current.seqNo} is paid; its amount cannot change`);
    }
    const changed = (Object.keys(values) as (keyof typeof values)[]).some(
      (key) => values[key] !== current[key],
    );
    if (changed) {
      diff.updates.push({
        id: current.id,
        seqNo: row.seqNo,
        seqChanged: current.seqNo !== row.seqNo,
        values,
      });
    }
  }
  for (const installment of existing) {
    if (keptIds.has(installment.id)) continue;
    if (installment.locked) {
      throw new LockedInstallmentError(`Installment ${installment.seqNo} is paid; it cannot be removed`);
    }
    diff.deletes.push(installment.id);
  }
  return diff;
};
