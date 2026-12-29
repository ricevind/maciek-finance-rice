// The contract the finance MCP Worker (mcp/) calls through a service binding to the FinanceRpc entrypoint.
// Self-contained on purpose: mcp/ imports this file, and it must not pull in the app Worker's code or Env.
// The two Workers deploy separately, so change it additively only: new methods and new optional fields are
// fine; a rename or removal ships as a new method first, and the old one goes once mcp/ has moved over.
// Units are the API's: money in integer minor units (grosze), dates as YYYY-MM-DD, months as YYYY-MM,
// times as ISO strings.

export const CONTRACT_VERSION = 1;

/** The signed-in person, from the caller's own Cloudflare Access login. */
export type RpcIdentity = { sub: string; email: string };

export type RpcError = { ok: false; status: number; error: string };
export type RpcResult<T> = { ok: true; data: T } | RpcError;

export const COUNTERPARTY_KINDS = [
  "client",
  "lender",
  "vendor",
  "institution",
  "employee",
  "owner",
  "other",
] as const;
export type CounterpartyKind = (typeof COUNTERPARTY_KINDS)[number];

export const INVOICE_FILTERS = ["all", "unpaid", "overdue", "expected", "paid"] as const;
export type InvoiceFilter = (typeof INVOICE_FILTERS)[number];

export const LIABILITY_KINDS = ["loan", "installment_purchase", "leasing", "other"] as const;
export type LiabilityKind = (typeof LIABILITY_KINDS)[number];

/** An existing counterparty, or a new one created together with the record. */
export type CounterpartyRef = { id: number } | { name: string; kind: CounterpartyKind };
/** An existing expense category, or one found by name (ignoring case) or created from it. */
export type CategoryRef = { id: number } | { name: string };

export type Me = { email: string; name: string | null };

export type Counterparty = {
  id: number;
  kind: CounterpartyKind;
  name: string;
  taxId: string | null;
  email: string | null;
};

export type Note = {
  id: number;
  body: string;
  updatedAt: string;
  /** Name or email of who saved it last. */
  updatedBy: string;
  earlierVersions: number;
} | null;

export type NoteVersion = { id: number; occurredAt: string; author: string | null; body: string };

export type InvoiceStatus = "expected" | "issued" | "paid" | "cancelled";

export type InvoiceRow = {
  id: number;
  number: string | null;
  title: string;
  status: InvoiceStatus;
  issueDate: string | null;
  dueDate: string | null;
  expectedDate: string | null;
  paidOn: string | null;
  currency: string;
  netAmount: number;
  vatAmount: number;
  grossAmount: number;
  counterpartyId: number;
  counterpartyName: string;
  /** Overdue is computed: an issued invoice past its due date. */
  displayStatus: InvoiceStatus | "overdue";
  daysLate: number | null;
};

export type InvoiceList = { items: InvoiceRow[]; count: number; totalGross: number };

export type Invoice = InvoiceRow & {
  description: string | null;
  source: string;
  note: Note;
  documents: { id: number; filename: string | null; mimeType: string | null }[];
};

export type CreateInvoiceInput = {
  counterparty: CounterpartyRef;
  /** "expected" needs no number or dates; "issued" and "paid" need number, issueDate and dueDate. */
  status: "expected" | "issued" | "paid";
  number?: string | null;
  title?: string | null;
  issueDate?: string | null;
  dueDate?: string | null;
  expectedDate?: string | null;
  /** Required when status is "paid". */
  paidOn?: string | null;
  netAmount: number;
  vatAmount?: number;
  description?: string | null;
};

export type ExpenseRow = {
  id: number;
  title: string;
  status: "planned" | "paid" | "cancelled";
  periodMonth: string | null;
  dueDate: string | null;
  paidOn: string | null;
  currency: string;
  amount: number;
  categoryId: number;
  categoryCode: string;
  categoryName: string;
  counterpartyId: number | null;
  counterpartyName: string | null;
};

export type ExpenseTotals = {
  total: number;
  paid: number;
  toPay: number;
  byCategory: { categoryId: number; code: string; name: string; amount: number }[];
};

export type ExpenseMonth = ExpenseTotals & { month: string; items: ExpenseRow[] };

export type Expense = ExpenseRow & { description: string | null; note: Note };

export type CreateExpenseInput = {
  category: CategoryRef;
  counterparty?: CounterpartyRef | null;
  title: string;
  amount: number;
  /** The month the expense settles, YYYY-MM. */
  periodMonth: string;
  status: "planned" | "paid";
  dueDate?: string | null;
  /** Required when status is "paid". */
  paidOn?: string | null;
  description?: string | null;
};

export type ExpenseCategory = { id: number; code: string; name: string };

export type LiabilityBalance = {
  totalToRepay: number;
  paidAmount: number;
  remainingAmount: number;
  unconfirmedCount: number;
  unconfirmedAmount: number;
  /** Confirmed buffer parts minus withdrawals. */
  buffer: number;
  plannedBuffer: number | null;
  arrears: number | null;
  nextInstallment: { seqNo: number; dueDate: string; leftToPay: number; bufferAmount: number } | null;
};

export type LiabilitySummary = {
  id: number;
  kind: LiabilityKind;
  status: "active" | "paid_off" | "cancelled";
  name: string;
  currency: string;
  amount: number;
  startDate: string | null;
  endDate: string | null;
  description: string | null;
  counterpartyId: number;
  counterpartyName: string;
  totalToRepay: number;
  lastDueDate: string | null;
  balance: LiabilityBalance;
};

export type Installment = {
  id: number;
  liabilityId: number;
  seqNo: number;
  dueDate: string;
  amount: number;
  bufferAmount: number;
  leftToPay: number;
  /** Fully covered by confirmed payments: its amount cannot change. */
  locked: boolean;
};

export type LiabilityPayment = {
  id: number;
  liabilityId: number;
  installmentId: number | null;
  status: "planned" | "confirmed" | "cancelled";
  paidOn: string;
  amount: number;
  bufferAmount: number;
  confirmedAt: string | null;
  note: string | null;
};

export type BufferWithdrawal = {
  id: number;
  liabilityId: number;
  status: "done" | "cancelled";
  withdrawnOn: string;
  amount: number;
  note: string | null;
};

export type Liability = LiabilitySummary & {
  installments: Installment[];
  payments: LiabilityPayment[];
  withdrawals: BufferWithdrawal[];
  note: Note;
};

export type CreateLiabilityInput = {
  kind: LiabilityKind;
  counterparty: CounterpartyRef;
  name: string;
  /** Amount to repay; split evenly over the installments, remainder on the last one. */
  amount: number;
  installmentCount: number;
  firstDueDate: string;
  /** Planned buffer per installment. */
  bufferAmount?: number;
  description?: string | null;
};

/** The whole schedule: rows with an id are kept (and updated), rows without one are added, missing ones go. */
export type ScheduleInput = {
  installments: { id?: number; dueDate: string; amount: number; bufferAmount: number }[];
};

export type ScheduleChange = { deleted: number; updated: number; inserted: number };

export type CreatePaymentInput = {
  paidOn: string;
  amount: number;
  bufferAmount?: number;
  /** Only confirmed payments count towards the balance and the buffer. */
  status: "planned" | "confirmed";
  installmentId?: number | null;
  note?: string | null;
};

export type CreateWithdrawalInput = { withdrawnOn: string; amount: number; note?: string | null };

export type NoteTarget = { invoiceId: number } | { liabilityId: number } | { expenseId: number };

export type Dashboard = {
  month: string;
  today: string;
  income: {
    toReceive: number;
    received: number;
    onTime: number;
    overdue: number;
    overdueCount: number;
    unpaidInvoices: InvoiceRow[];
  };
  expenses: ExpenseTotals;
  installments: {
    leftToPay: number;
    items: {
      liabilityId: number;
      liabilityName: string;
      installmentId: number;
      seqNo: number;
      dueDate: string;
      amount: number;
      leftToPay: number;
    }[];
    unconfirmedCount: number;
  };
  liabilities: LiabilitySummary[];
};

export type Created = { id: number };

export interface FinanceRpcContract {
  contractVersion(): number;
  getMe(identity: RpcIdentity): Promise<RpcResult<Me>>;
  getDashboard(identity: RpcIdentity, month?: string): Promise<RpcResult<Dashboard>>;
  listCounterparties(identity: RpcIdentity): Promise<RpcResult<Counterparty[]>>;

  listInvoices(identity: RpcIdentity, filter?: InvoiceFilter, q?: string): Promise<RpcResult<InvoiceList>>;
  getInvoice(identity: RpcIdentity, invoiceId: number): Promise<RpcResult<Invoice>>;
  createInvoice(identity: RpcIdentity, input: CreateInvoiceInput): Promise<RpcResult<Created>>;
  markInvoicePaid(identity: RpcIdentity, invoiceId: number, paidOn: string): Promise<RpcResult<Created>>;

  listExpenses(identity: RpcIdentity, month?: string): Promise<RpcResult<ExpenseMonth>>;
  getExpense(identity: RpcIdentity, expenseId: number): Promise<RpcResult<Expense>>;
  createExpense(identity: RpcIdentity, input: CreateExpenseInput): Promise<RpcResult<Created>>;
  markExpensePaid(identity: RpcIdentity, expenseId: number, paidOn: string): Promise<RpcResult<Created>>;
  listExpenseCategories(identity: RpcIdentity): Promise<RpcResult<ExpenseCategory[]>>;
  createExpenseCategory(identity: RpcIdentity, name: string): Promise<RpcResult<ExpenseCategory>>;

  listLiabilities(identity: RpcIdentity): Promise<RpcResult<LiabilitySummary[]>>;
  getLiability(identity: RpcIdentity, liabilityId: number): Promise<RpcResult<Liability>>;
  createLiability(identity: RpcIdentity, input: CreateLiabilityInput): Promise<RpcResult<Created>>;
  setSchedule(
    identity: RpcIdentity,
    liabilityId: number,
    input: ScheduleInput,
  ): Promise<RpcResult<ScheduleChange>>;
  addPayment(
    identity: RpcIdentity,
    liabilityId: number,
    input: CreatePaymentInput,
  ): Promise<RpcResult<Created>>;
  confirmPayment(
    identity: RpcIdentity,
    liabilityId: number,
    paymentId: number,
    bufferAmount?: number,
  ): Promise<RpcResult<Created>>;
  cancelPayment(identity: RpcIdentity, liabilityId: number, paymentId: number): Promise<RpcResult<Created>>;
  addBufferWithdrawal(
    identity: RpcIdentity,
    liabilityId: number,
    input: CreateWithdrawalInput,
  ): Promise<RpcResult<Created>>;
  cancelBufferWithdrawal(
    identity: RpcIdentity,
    liabilityId: number,
    withdrawalId: number,
  ): Promise<RpcResult<Created>>;

  saveNote(identity: RpcIdentity, target: NoteTarget, body: string): Promise<RpcResult<Note>>;
  getNoteHistory(identity: RpcIdentity, noteId: number): Promise<RpcResult<NoteVersion[]>>;
}
