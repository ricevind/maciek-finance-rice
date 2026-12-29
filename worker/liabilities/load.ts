import { and, asc, eq, inArray, isNull, ne, type SQL } from "drizzle-orm";
import type { createDb } from "../db/client.ts";
import {
  counterparties,
  liabilities,
  liabilityBufferWithdrawals,
  liabilityInstallments,
  liabilityPayments,
} from "../db/schema.ts";
import { installmentCoverage, liabilityBalance } from "../finance/liability-balance.ts";

type Db = ReturnType<typeof createDb>;

const liabilityColumns = {
  id: liabilities.id,
  kind: liabilities.kind,
  status: liabilities.status,
  name: liabilities.name,
  currency: liabilities.currency,
  amount: liabilities.principalAmount,
  startDate: liabilities.startDate,
  endDate: liabilities.endDate,
  description: liabilities.description,
  counterpartyId: counterparties.id,
  counterpartyName: counterparties.name,
};

const installmentColumns = {
  id: liabilityInstallments.id,
  liabilityId: liabilityInstallments.liabilityId,
  seqNo: liabilityInstallments.seqNo,
  dueDate: liabilityInstallments.dueDate,
  amount: liabilityInstallments.amount,
  bufferAmount: liabilityInstallments.bufferAmount,
};

const paymentColumns = {
  id: liabilityPayments.id,
  liabilityId: liabilityPayments.liabilityId,
  installmentId: liabilityPayments.installmentId,
  status: liabilityPayments.status,
  paidOn: liabilityPayments.paidOn,
  amount: liabilityPayments.amount,
  bufferAmount: liabilityPayments.bufferAmount,
  confirmedAt: liabilityPayments.confirmedAt,
  note: liabilityPayments.note,
};

const withdrawalColumns = {
  id: liabilityBufferWithdrawals.id,
  liabilityId: liabilityBufferWithdrawals.liabilityId,
  status: liabilityBufferWithdrawals.status,
  withdrawnOn: liabilityBufferWithdrawals.withdrawnOn,
  amount: liabilityBufferWithdrawals.amount,
  note: liabilityBufferWithdrawals.note,
};

/**
 * Liabilities with their schedule, payments, buffer withdrawals and computed balance. Installments carry
 * what is left to pay on each after confirmed payments, and whether they are locked.
 */
export const loadLiabilities = async (db: Db, today: string, where?: SQL) => {
  const rows = await db
    .select(liabilityColumns)
    .from(liabilities)
    .innerJoin(counterparties, eq(counterparties.id, liabilities.counterpartyId))
    .where(and(isNull(liabilities.deletedAt), where))
    .orderBy(asc(liabilities.status), asc(liabilities.name));
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.id);
  const [installments, payments, withdrawals] = await Promise.all([
    db
      .select(installmentColumns)
      .from(liabilityInstallments)
      .where(and(inArray(liabilityInstallments.liabilityId, ids), isNull(liabilityInstallments.deletedAt)))
      .orderBy(asc(liabilityInstallments.seqNo)),
    db
      .select(paymentColumns)
      .from(liabilityPayments)
      .where(
        and(
          inArray(liabilityPayments.liabilityId, ids),
          isNull(liabilityPayments.deletedAt),
          ne(liabilityPayments.status, "cancelled"),
        ),
      )
      .orderBy(asc(liabilityPayments.paidOn), asc(liabilityPayments.id)),
    db
      .select(withdrawalColumns)
      .from(liabilityBufferWithdrawals)
      .where(
        and(
          inArray(liabilityBufferWithdrawals.liabilityId, ids),
          isNull(liabilityBufferWithdrawals.deletedAt),
        ),
      )
      .orderBy(asc(liabilityBufferWithdrawals.withdrawnOn), asc(liabilityBufferWithdrawals.id)),
  ]);

  return rows.map((liability) => {
    const schedule = installments.filter((installment) => installment.liabilityId === liability.id);
    const ownPayments = payments.filter((payment) => payment.liabilityId === liability.id);
    const ownWithdrawals = withdrawals.filter((withdrawal) => withdrawal.liabilityId === liability.id);
    const balance = liabilityBalance({
      amount: liability.amount,
      installments: schedule,
      payments: ownPayments,
      withdrawals: ownWithdrawals,
      today,
    });
    return {
      ...liability,
      totalToRepay: balance.totalToRepay,
      lastDueDate: schedule.at(-1)?.dueDate ?? liability.endDate,
      balance,
      installments: installmentCoverage(schedule, balance.paidAmount),
      payments: ownPayments,
      withdrawals: ownWithdrawals,
    };
  });
};

export type LoadedLiability = Awaited<ReturnType<typeof loadLiabilities>>[number];

export const loadLiability = async (db: Db, today: string, id: number) =>
  (await loadLiabilities(db, today, eq(liabilities.id, id)))[0];
