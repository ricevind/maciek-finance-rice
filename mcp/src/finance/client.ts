import { z } from "zod";
import {
  CONTRACT_VERSION,
  type CreateExpenseInput,
  type CreateInvoiceInput,
  type CreateLiabilityInput,
  type CreatePaymentInput,
  type CreateWithdrawalInput,
  type FinanceRpcContract,
  type InvoiceFilter,
  type NoteTarget,
  type RpcIdentity,
  type RpcResult,
  type ScheduleInput,
} from "../../../worker/rpc/contract.ts";

// Every method answers a Promise across the binding, even ones that are synchronous in the app.
export type FinanceRpc = {
  [K in keyof FinanceRpcContract]: FinanceRpcContract[K] extends (...args: infer A) => infer R
    ? (...args: A) => Promise<Awaited<R>>
    : never;
};

const resultEnvelope = z.union([
  z.object({ ok: z.literal(true), data: z.unknown() }),
  z.object({ ok: z.literal(false), status: z.number().int(), error: z.string() }),
]);

export class FinanceUnavailable extends Error {}

/**
 * The finance binding with the person's identity filled in. A result that is not the contract's
 * envelope, or an app whose contract is older than ours, becomes an error, never data.
 */
export const financeClient = (binding: FinanceRpc, identity: RpcIdentity) => {
  let versionChecked: Promise<void> | undefined;
  const checkVersion = () =>
    (versionChecked ??= binding.contractVersion().then((version) => {
      if (typeof version !== "number" || version < CONTRACT_VERSION) {
        throw new FinanceUnavailable(
          `maciek-finance-rice contract ${version} is older than ${CONTRACT_VERSION}; deploy the app first`,
        );
      }
    }));

  const call = async <T>(run: () => Promise<RpcResult<T>>): Promise<RpcResult<T>> => {
    await checkVersion();
    const result = await run();
    if (!resultEnvelope.safeParse(result).success) {
      throw new FinanceUnavailable("maciek-finance-rice answered outside its contract");
    }
    return result;
  };

  return {
    getMe: () => call(() => binding.getMe(identity)),
    getDashboard: (month?: string) => call(() => binding.getDashboard(identity, month)),
    listCounterparties: () => call(() => binding.listCounterparties(identity)),
    listInvoices: (filter?: InvoiceFilter, q?: string) =>
      call(() => binding.listInvoices(identity, filter, q)),
    getInvoice: (invoiceId: number) => call(() => binding.getInvoice(identity, invoiceId)),
    createInvoice: (input: CreateInvoiceInput) => call(() => binding.createInvoice(identity, input)),
    markInvoicePaid: (invoiceId: number, paidOn: string) =>
      call(() => binding.markInvoicePaid(identity, invoiceId, paidOn)),
    listExpenses: (month?: string) => call(() => binding.listExpenses(identity, month)),
    getExpense: (expenseId: number) => call(() => binding.getExpense(identity, expenseId)),
    createExpense: (input: CreateExpenseInput) => call(() => binding.createExpense(identity, input)),
    markExpensePaid: (expenseId: number, paidOn: string) =>
      call(() => binding.markExpensePaid(identity, expenseId, paidOn)),
    listExpenseCategories: () => call(() => binding.listExpenseCategories(identity)),
    createExpenseCategory: (name: string) => call(() => binding.createExpenseCategory(identity, name)),
    listLiabilities: () => call(() => binding.listLiabilities(identity)),
    getLiability: (liabilityId: number) => call(() => binding.getLiability(identity, liabilityId)),
    createLiability: (input: CreateLiabilityInput) => call(() => binding.createLiability(identity, input)),
    setSchedule: (liabilityId: number, input: ScheduleInput) =>
      call(() => binding.setSchedule(identity, liabilityId, input)),
    addPayment: (liabilityId: number, input: CreatePaymentInput) =>
      call(() => binding.addPayment(identity, liabilityId, input)),
    confirmPayment: (liabilityId: number, paymentId: number, bufferAmount?: number) =>
      call(() => binding.confirmPayment(identity, liabilityId, paymentId, bufferAmount)),
    cancelPayment: (liabilityId: number, paymentId: number) =>
      call(() => binding.cancelPayment(identity, liabilityId, paymentId)),
    addBufferWithdrawal: (liabilityId: number, input: CreateWithdrawalInput) =>
      call(() => binding.addBufferWithdrawal(identity, liabilityId, input)),
    cancelBufferWithdrawal: (liabilityId: number, withdrawalId: number) =>
      call(() => binding.cancelBufferWithdrawal(identity, liabilityId, withdrawalId)),
    saveNote: (target: NoteTarget, body: string) => call(() => binding.saveNote(identity, target, body)),
    getNoteHistory: (noteId: number) => call(() => binding.getNoteHistory(identity, noteId)),
  };
};

export type FinanceClient = ReturnType<typeof financeClient>;
