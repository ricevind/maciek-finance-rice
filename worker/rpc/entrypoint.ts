import { WorkerEntrypoint } from "cloudflare:workers";
import { hc } from "hono/client";
import { createMiddleware } from "hono/factory";
import type { AccessAuthEnv } from "../auth/access.ts";
import { createApi, type AppType } from "../index.ts";
import {
  CONTRACT_VERSION,
  type Counterparty,
  type Created,
  type CreateExpenseInput,
  type CreateInvoiceInput,
  type CreateLiabilityInput,
  type CreatePaymentInput,
  type CreateWithdrawalInput,
  type Dashboard,
  type Expense,
  type ExpenseCategory,
  type ExpenseMonth,
  type FinanceRpcContract,
  type Invoice,
  type InvoiceFilter,
  type InvoiceList,
  type Liability,
  type LiabilitySummary,
  type Me,
  type Note,
  type NoteTarget,
  type NoteVersion,
  type RpcError,
  type RpcIdentity,
  type RpcResult,
  type ScheduleChange,
  type ScheduleInput,
} from "./contract.ts";

const RPC_ORIGIN = "http://maciek-finance-rice.rpc";

// Only Workers in the same Cloudflare account can bind to a named entrypoint, so the caller's word on who
// is signed in is trusted here and nowhere else. The public /api keeps verifying the Access JWT.
const callerIdentity = (identity: RpcIdentity) =>
  createMiddleware<AccessAuthEnv>(async (c, next) => {
    c.set("identity", { sub: identity.sub, email: identity.email, expiresAt: null });
    await next();
  });

const isIdentity = (identity: unknown): identity is RpcIdentity =>
  typeof identity === "object" &&
  identity !== null &&
  typeof (identity as RpcIdentity).sub === "string" &&
  (identity as RpcIdentity).sub.length > 0 &&
  typeof (identity as RpcIdentity).email === "string" &&
  (identity as RpcIdentity).email.includes("@");

const ok = <T>(data: T): RpcResult<T> => ({ ok: true, data });

const fail = async (response: {
  status: number;
  statusText: string;
  text(): Promise<string>;
}): Promise<RpcError> => ({
  ok: false,
  status: response.status,
  error: (await response.text()) || response.statusText,
});

const invalidIdentity: RpcError = { ok: false, status: 401, error: "Missing or invalid identity" };

type Answer = { ok: boolean; status: number; statusText: string; text(): Promise<string> };
// The typed client's answers: the route's own JSON, and the validator's 400. Everything but the 400.
type Success<R> = R extends { status: infer S; json(): Promise<infer T> }
  ? [S] extends [400]
    ? never
    : T
  : never;

/** The API's JSON on success, its own message on failure. */
const relay = async <R extends Answer>(response: R): Promise<RpcResult<Success<R>>> =>
  response.ok ? ok(await (response as unknown as { json(): Promise<Success<R>> }).json()) : fail(response);

/**
 * The finance API for other Workers of this account (the MCP Worker in mcp/). Every method runs the same
 * Hono app the SPA calls, in-process, as the caller's user: validation, `authoredBy` and the audit log
 * apply exactly as in the app, so every change made through MCP carries its author.
 */
export class FinanceRpc extends WorkerEntrypoint<Env> implements FinanceRpcContract {
  private client(identity: RpcIdentity) {
    const app = createApi(callerIdentity(identity));
    return hc<AppType>(RPC_ORIGIN, {
      fetch: (input: RequestInfo | URL, init?: RequestInit) =>
        app.fetch(new Request(input, init), this.env, this.ctx),
      headers: { Origin: RPC_ORIGIN },
    }).api;
  }

  private async as<T>(
    identity: RpcIdentity,
    run: (api: ReturnType<FinanceRpc["client"]>) => Promise<RpcResult<T>>,
  ): Promise<RpcResult<T>> {
    if (!isIdentity(identity)) return invalidIdentity;
    return run(this.client(identity));
  }

  contractVersion() {
    return CONTRACT_VERSION;
  }

  getMe(identity: RpcIdentity) {
    return this.as<Me>(identity, async (api) => {
      const response = await api.me.$get();
      if (!response.ok) return fail(response);
      const { email, name } = await response.json();
      return ok({ email, name });
    });
  }

  getDashboard(identity: RpcIdentity, month?: string) {
    return this.as<Dashboard>(identity, async (api) =>
      relay(await api.dashboard.$get({ query: month ? { month } : {} })),
    );
  }

  listCounterparties(identity: RpcIdentity) {
    return this.as<Counterparty[]>(identity, async (api) => relay(await api.counterparties.$get()));
  }

  listInvoices(identity: RpcIdentity, filter?: InvoiceFilter, q?: string) {
    return this.as<InvoiceList>(identity, async (api) =>
      relay(await api.invoices.$get({ query: { ...(filter && { filter }), ...(q && { q }) } })),
    );
  }

  getInvoice(identity: RpcIdentity, invoiceId: number) {
    return this.as<Invoice>(identity, async (api) =>
      relay(await api.invoices[":id"].$get({ param: { id: String(invoiceId) } })),
    );
  }

  createInvoice(identity: RpcIdentity, input: CreateInvoiceInput) {
    return this.as<Created>(identity, async (api) => relay(await api.invoices.$post({ json: input })));
  }

  markInvoicePaid(identity: RpcIdentity, invoiceId: number, paidOn: string) {
    return this.as<Created>(identity, async (api) =>
      relay(await api.invoices[":id"].pay.$post({ param: { id: String(invoiceId) }, json: { paidOn } })),
    );
  }

  listExpenses(identity: RpcIdentity, month?: string) {
    return this.as<ExpenseMonth>(identity, async (api) =>
      relay(await api.expenses.$get({ query: month ? { month } : {} })),
    );
  }

  getExpense(identity: RpcIdentity, expenseId: number) {
    return this.as<Expense>(identity, async (api) =>
      relay(await api.expenses[":id"].$get({ param: { id: String(expenseId) } })),
    );
  }

  createExpense(identity: RpcIdentity, input: CreateExpenseInput) {
    return this.as<Created>(identity, async (api) => relay(await api.expenses.$post({ json: input })));
  }

  markExpensePaid(identity: RpcIdentity, expenseId: number, paidOn: string) {
    return this.as<Created>(identity, async (api) =>
      relay(await api.expenses[":id"].pay.$post({ param: { id: String(expenseId) }, json: { paidOn } })),
    );
  }

  listExpenseCategories(identity: RpcIdentity) {
    return this.as<ExpenseCategory[]>(identity, async (api) => relay(await api["expense-categories"].$get()));
  }

  createExpenseCategory(identity: RpcIdentity, name: string) {
    return this.as<ExpenseCategory>(identity, async (api) =>
      relay(await api["expense-categories"].$post({ json: { name } })),
    );
  }

  listLiabilities(identity: RpcIdentity) {
    return this.as<LiabilitySummary[]>(identity, async (api) => relay(await api.liabilities.$get()));
  }

  getLiability(identity: RpcIdentity, liabilityId: number) {
    return this.as<Liability>(identity, async (api) =>
      relay(await api.liabilities[":id"].$get({ param: { id: String(liabilityId) } })),
    );
  }

  createLiability(identity: RpcIdentity, input: CreateLiabilityInput) {
    return this.as<Created>(identity, async (api) => relay(await api.liabilities.$post({ json: input })));
  }

  setSchedule(identity: RpcIdentity, liabilityId: number, input: ScheduleInput) {
    return this.as<ScheduleChange>(identity, async (api) =>
      relay(await api.liabilities[":id"].schedule.$put({ param: { id: String(liabilityId) }, json: input })),
    );
  }

  addPayment(identity: RpcIdentity, liabilityId: number, input: CreatePaymentInput) {
    return this.as<Created>(identity, async (api) =>
      relay(await api.liabilities[":id"].payments.$post({ param: { id: String(liabilityId) }, json: input })),
    );
  }

  confirmPayment(identity: RpcIdentity, liabilityId: number, paymentId: number, bufferAmount?: number) {
    return this.as<Created>(identity, async (api) =>
      relay(
        await api.liabilities[":id"].payments[":paymentId"].confirm.$post({
          param: { id: String(liabilityId), paymentId: String(paymentId) },
          json: bufferAmount === undefined ? {} : { bufferAmount },
        }),
      ),
    );
  }

  cancelPayment(identity: RpcIdentity, liabilityId: number, paymentId: number) {
    return this.as<Created>(identity, async (api) =>
      relay(
        await api.liabilities[":id"].payments[":paymentId"].cancel.$post({
          param: { id: String(liabilityId), paymentId: String(paymentId) },
        }),
      ),
    );
  }

  addBufferWithdrawal(identity: RpcIdentity, liabilityId: number, input: CreateWithdrawalInput) {
    return this.as<Created>(identity, async (api) =>
      relay(
        await api.liabilities[":id"]["buffer-withdrawals"].$post({
          param: { id: String(liabilityId) },
          json: input,
        }),
      ),
    );
  }

  cancelBufferWithdrawal(identity: RpcIdentity, liabilityId: number, withdrawalId: number) {
    return this.as<Created>(identity, async (api) =>
      relay(
        await api.liabilities[":id"]["buffer-withdrawals"][":withdrawalId"].cancel.$post({
          param: { id: String(liabilityId), withdrawalId: String(withdrawalId) },
        }),
      ),
    );
  }

  saveNote(identity: RpcIdentity, target: NoteTarget, body: string) {
    return this.as<Note>(identity, async (api) => relay(await api.notes.$put({ json: { target, body } })));
  }

  getNoteHistory(identity: RpcIdentity, noteId: number) {
    return this.as<NoteVersion[]>(identity, async (api) =>
      relay(await api.notes[":id"].history.$get({ param: { id: String(noteId) } })),
    );
  }
}
