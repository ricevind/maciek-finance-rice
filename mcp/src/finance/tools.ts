import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import {
  COUNTERPARTY_KINDS,
  INVOICE_FILTERS,
  LIABILITY_KINDS,
  type NoteTarget,
  type RpcResult,
} from "../../../worker/rpc/contract.ts";
import type { Props } from "../auth/props.ts";
import { READ, WRITE } from "../auth/scopes.ts";
import { FinanceUnavailable, financeClient, type FinanceClient, type FinanceRpc } from "./client.ts";

const text = (value: unknown) => ({
  content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }],
});
const failure = (message: string) => ({ isError: true, content: [{ type: "text" as const, text: message }] });

// The app's own message for 4xx (it is written for people); anything else is an outage.
const answer = async <T>(run: () => Promise<RpcResult<T>>) => {
  try {
    const result = await run();
    return result.ok
      ? text(result.data)
      : failure(`maciek-finance answered ${result.status}: ${result.error}`);
  } catch (error) {
    if (error instanceof FinanceUnavailable) return failure(error.message);
    console.error("maciek-finance call failed", error);
    return failure("maciek-finance could not be reached. Try again in a moment.");
  }
};

const readOnly = { readOnlyHint: true, openWorldHint: false } as const;
const write = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
} as const;
const destructive = { ...write, destructiveHint: true } as const;

const MONEY = "Money is integer grosze (minor units): 1 250,00 zł is 125000.";

const id = z.number().int().positive();
const grosze = z.number().int().min(0).max(1_000_000_000_00);
const positiveGrosze = grosze.positive();
const date = z.iso.date().describe("YYYY-MM-DD");
const month = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
  .describe("YYYY-MM");
const optionalText = (max: number) => z.string().trim().max(max).nullish();
const name = z.string().trim().min(1).max(200);

const counterparty = z
  .union([
    z.object({ id }).describe("An existing counterparty (finance_list_counterparties)"),
    z
      .object({ name, kind: z.enum(COUNTERPARTY_KINDS) })
      .describe("A new counterparty, created with the record; check the list first so it is not doubled"),
  ])
  .describe("Who the record is with");

const category = z
  .union([
    z.object({ id }).describe("An existing category (finance_list_expense_categories)"),
    z.object({ name }).describe("A category by name: found ignoring case, or created"),
  ])
  .describe("The expense category");

const RECORD_TYPES = ["invoice", "expense", "liability"] as const;
const noteTarget = (recordType: (typeof RECORD_TYPES)[number], recordId: number): NoteTarget =>
  recordType === "invoice"
    ? { invoiceId: recordId }
    : recordType === "expense"
      ? { expenseId: recordId }
      : { liabilityId: recordId };

const registerReadTools = (server: McpServer, finance: FinanceClient) => {
  server.registerTool(
    "finance_get_me",
    { description: "The signed-in Maciek Finance user: email and display name.", annotations: readOnly },
    () => answer(() => finance.getMe()),
  );

  server.registerTool(
    "finance_get_dashboard",
    {
      description:
        "One month at a glance: income (received, to receive, overdue invoices), expenses by category, " +
        `installments due that month and the active liabilities with their balances. ${MONEY}`,
      inputSchema: z.object({ month: month.optional().describe("YYYY-MM; the current month when left out") }),
      annotations: readOnly,
    },
    ({ month }) => answer(() => finance.getDashboard(month)),
  );

  server.registerTool(
    "finance_list_counterparties",
    {
      description: "Clients, lenders, vendors, institutions, employees and owners, with their ids.",
      annotations: readOnly,
    },
    () => answer(() => finance.listCounterparties()),
  );

  server.registerTool(
    "finance_list_invoices",
    {
      description:
        "Income invoices with counterparty, dates, net/VAT/gross and display status (overdue is an issued " +
        `invoice past its due date, with daysLate). ${MONEY}`,
      inputSchema: z.object({
        filter: z.enum(INVOICE_FILTERS).optional().describe('Which invoices; "all" when left out'),
        q: z.string().trim().max(100).optional().describe("Search counterparty name or invoice number"),
      }),
      annotations: readOnly,
    },
    ({ filter, q }) => answer(() => finance.listInvoices(filter, q)),
  );

  server.registerTool(
    "finance_get_invoice",
    {
      description: `One invoice with its description, note and attached documents. ${MONEY}`,
      inputSchema: z.object({ invoiceId: id }),
      annotations: readOnly,
    },
    ({ invoiceId }) => answer(() => finance.getInvoice(invoiceId)),
  );

  server.registerTool(
    "finance_list_expenses",
    {
      description: `The expenses of one settlement month, with totals paid, to pay and per category. ${MONEY}`,
      inputSchema: z.object({ month: month.optional().describe("YYYY-MM; the current month when left out") }),
      annotations: readOnly,
    },
    ({ month }) => answer(() => finance.listExpenses(month)),
  );

  server.registerTool(
    "finance_get_expense",
    {
      description: `One expense with its description and note. ${MONEY}`,
      inputSchema: z.object({ expenseId: id }),
      annotations: readOnly,
    },
    ({ expenseId }) => answer(() => finance.getExpense(expenseId)),
  );

  server.registerTool(
    "finance_list_expense_categories",
    {
      description: "The active expense categories (ZUS, tax office, salary, fuel, ...).",
      annotations: readOnly,
    },
    () => answer(() => finance.listExpenseCategories()),
  );

  server.registerTool(
    "finance_list_liabilities",
    {
      description:
        "Long-term liabilities (loans, installment purchases, leasing) with lender and balance: paid, " +
        `remaining, arrears, buffer and the next installment. ${MONEY}`,
      annotations: readOnly,
    },
    () => answer(() => finance.listLiabilities()),
  );

  server.registerTool(
    "finance_get_liability",
    {
      description:
        "One liability with its installment schedule (what is left to pay on each, locked when fully paid), " +
        `payments, buffer withdrawals and note. ${MONEY}`,
      inputSchema: z.object({ liabilityId: id }),
      annotations: readOnly,
    },
    ({ liabilityId }) => answer(() => finance.getLiability(liabilityId)),
  );

  server.registerTool(
    "finance_get_note_history",
    {
      description: "Every saved version of a note, newest first, with who saved it and when.",
      inputSchema: z.object({ noteId: id.describe("The note's id, from a record's note") }),
      annotations: readOnly,
    },
    ({ noteId }) => answer(() => finance.getNoteHistory(noteId)),
  );
};

const registerWriteTools = (server: McpServer, finance: FinanceClient) => {
  server.registerTool(
    "finance_create_invoice",
    {
      description:
        'Add an income invoice. "expected" is money still to invoice (no number needed); "issued" and "paid" ' +
        `need number, issueDate and dueDate, and "paid" needs paidOn. Gross is net + VAT. ${MONEY}`,
      inputSchema: z.object({
        counterparty,
        status: z.enum(["expected", "issued", "paid"]),
        number: optionalText(100),
        title: optionalText(200).describe("Defaults to the number"),
        issueDate: date.nullish(),
        dueDate: date.nullish(),
        expectedDate: date.nullish().describe("When an expected invoice should come in"),
        paidOn: date.nullish(),
        netAmount: grosze,
        vatAmount: grosze.optional().describe("0 when left out"),
        description: optionalText(2000),
      }),
      annotations: write,
    },
    (input) => answer(() => finance.createInvoice(input)),
  );

  server.registerTool(
    "finance_mark_invoice_paid",
    {
      description: "Mark an issued invoice paid in full (partial payments are not tracked).",
      inputSchema: z.object({ invoiceId: id, paidOn: date }),
      annotations: write,
    },
    ({ invoiceId, paidOn }) => answer(() => finance.markInvoicePaid(invoiceId, paidOn)),
  );

  server.registerTool(
    "finance_create_expense",
    {
      description:
        'Add an expense for a settlement month, "planned" (to pay) or "paid" (needs paidOn). Liabilities ' +
        `and their installments are not expenses: use the liability tools for them. ${MONEY}`,
      inputSchema: z.object({
        category,
        counterparty: counterparty.nullish(),
        title: name,
        amount: positiveGrosze,
        periodMonth: month.describe("The month the expense belongs to, YYYY-MM"),
        status: z.enum(["planned", "paid"]),
        dueDate: date.nullish(),
        paidOn: date.nullish(),
        description: optionalText(2000),
      }),
      annotations: write,
    },
    (input) => answer(() => finance.createExpense(input)),
  );

  server.registerTool(
    "finance_mark_expense_paid",
    {
      description: "Mark a planned expense paid.",
      inputSchema: z.object({ expenseId: id, paidOn: date }),
      annotations: write,
    },
    ({ expenseId, paidOn }) => answer(() => finance.markExpensePaid(expenseId, paidOn)),
  );

  server.registerTool(
    "finance_create_expense_category",
    {
      description: "Find an expense category by name (ignoring case) or create it.",
      inputSchema: z.object({ name }),
      annotations: { ...write, idempotentHint: true },
    },
    ({ name }) => answer(() => finance.createExpenseCategory(name)),
  );

  server.registerTool(
    "finance_create_liability",
    {
      description:
        "Add a long-term liability. Its schedule is created with it: amount split evenly over installmentCount " +
        "monthly installments from firstDueDate (remainder on the last), each with the planned buffer. " +
        `Change single installments afterwards with finance_set_liability_schedule. ${MONEY}`,
      inputSchema: z.object({
        kind: z.enum(LIABILITY_KINDS),
        counterparty,
        name,
        amount: positiveGrosze.describe("Amount to repay"),
        installmentCount: z.number().int().min(1).max(600),
        firstDueDate: date,
        bufferAmount: grosze.optional().describe("Planned buffer per installment; 0 when left out"),
        description: optionalText(2000),
      }),
      annotations: write,
    },
    (input) => answer(() => finance.createLiability(input)),
  );

  server.registerTool(
    "finance_set_liability_schedule",
    {
      description:
        "Save a liability's whole installment schedule: rows with an id are updated, rows without one are added, " +
        "and installments left out are removed. Read it first with finance_get_liability and send every row " +
        "you want to keep; locked (fully paid) installments cannot change. Show the person the new schedule " +
        `and save only once they confirm. ${MONEY}`,
      inputSchema: z.object({
        liabilityId: id,
        installments: z
          .array(
            z.object({
              id: id.optional().describe("An existing installment's id; leave out for a new one"),
              dueDate: date,
              amount: positiveGrosze,
              bufferAmount: grosze,
            }),
          )
          .max(600),
      }),
      annotations: destructive,
    },
    ({ liabilityId, installments }) => answer(() => finance.setSchedule(liabilityId, { installments })),
  );

  server.registerTool(
    "finance_add_liability_payment",
    {
      description:
        'Record a payment on a liability. "planned" is a payment still to be confirmed; only "confirmed" ones ' +
        "count towards the balance and the buffer. bufferAmount is the part paid into the buffer on top of " +
        `amount. ${MONEY}`,
      inputSchema: z.object({
        liabilityId: id,
        paidOn: date,
        amount: positiveGrosze,
        bufferAmount: grosze.optional().describe("0 when left out"),
        status: z.enum(["planned", "confirmed"]),
        installmentId: id.nullish().describe("The installment it pays, if any"),
        note: optionalText(500),
      }),
      annotations: write,
    },
    ({ liabilityId, ...input }) => answer(() => finance.addPayment(liabilityId, input)),
  );

  server.registerTool(
    "finance_confirm_liability_payment",
    {
      description: `Confirm a planned payment, optionally setting the buffer part that was actually paid. ${MONEY}`,
      inputSchema: z.object({ liabilityId: id, paymentId: id, bufferAmount: grosze.optional() }),
      annotations: write,
    },
    ({ liabilityId, paymentId, bufferAmount }) =>
      answer(() => finance.confirmPayment(liabilityId, paymentId, bufferAmount)),
  );

  server.registerTool(
    "finance_cancel_liability_payment",
    {
      description: "Cancel a planned (not yet confirmed) payment. Confirm with the person first.",
      inputSchema: z.object({ liabilityId: id, paymentId: id }),
      annotations: destructive,
    },
    ({ liabilityId, paymentId }) => answer(() => finance.cancelPayment(liabilityId, paymentId)),
  );

  server.registerTool(
    "finance_add_buffer_withdrawal",
    {
      description: `Take money out of a liability's buffer; it cannot exceed the buffer. ${MONEY}`,
      inputSchema: z.object({
        liabilityId: id,
        withdrawnOn: date,
        amount: positiveGrosze,
        note: optionalText(500),
      }),
      annotations: write,
    },
    ({ liabilityId, ...input }) => answer(() => finance.addBufferWithdrawal(liabilityId, input)),
  );

  server.registerTool(
    "finance_cancel_buffer_withdrawal",
    {
      description:
        "Cancel a buffer withdrawal; the money counts in the buffer again. Confirm with the person first.",
      inputSchema: z.object({ liabilityId: id, withdrawalId: id }),
      annotations: destructive,
    },
    ({ liabilityId, withdrawalId }) =>
      answer(() => finance.cancelBufferWithdrawal(liabilityId, withdrawalId)),
  );

  server.registerTool(
    "finance_save_note",
    {
      description:
        "Create or replace the one note of an invoice, expense or liability; earlier versions stay in its " +
        "history. An empty body deletes the note: confirm with the person first.",
      inputSchema: z.object({
        recordType: z.enum(RECORD_TYPES),
        recordId: id,
        body: z.string().trim().max(10_000),
      }),
      annotations: { ...write, destructiveHint: true, idempotentHint: true },
    },
    ({ recordType, recordId, body }) =>
      answer(() => finance.saveNote(noteTarget(recordType, recordId), body)),
  );
};

/** The tools the person's scopes allow; write tools only with finance:write. */
export const registerFinanceTools = (server: McpServer, props: Props, env: Env) => {
  if (!props.scopes.includes(READ) && !props.scopes.includes(WRITE)) return;
  const finance = financeClient(env.FINANCE as unknown as FinanceRpc, { sub: props.sub, email: props.email });
  registerReadTools(server, finance);
  if (props.scopes.includes(WRITE)) registerWriteTools(server, finance);
};
