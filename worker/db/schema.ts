import { sql } from "drizzle-orm";
import {
  type AnySQLiteColumn,
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const createdAt = () =>
  integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`);

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull().unique(),
  name: text("name"),
  createdAt: createdAt(),
});

export const userIdentities = sqliteTable(
  "user_identities",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider", { enum: ["cf_access"] }).notNull(),
    providerSubject: text("provider_subject").notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("user_identities_provider_subject_unique").on(table.provider, table.providerSubject),
    index("user_identities_user_id_idx").on(table.userId),
  ],
);

// ── Finance ─────────────────────────────────────────────────────────────
// Shared company books: every signed-in user reads and edits every row.
// Every finance table carries the audit columns below; SQLite triggers
// (worker/db/audit-triggers.ts) copy each insert and update into audit_log.

const auditColumns = () => ({
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(cast(unixepoch('subsec') * 1000 as integer))`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(cast(unixepoch('subsec') * 1000 as integer))`),
  updatedBy: integer("updated_by")
    .notNull()
    .references(() => users.id),
  deletedAt: integer("deleted_at", { mode: "timestamp_ms" }),
});

const money = (name: string) => integer(name);
const currency = () => text("currency").notNull().default("PLN");
/** Calendar date as `YYYY-MM-DD`. */
const date = (name: string) => text(name);
const recordSource = () =>
  text("source", { enum: ["manual", "historical", "import"] })
    .notNull()
    .default("manual");

const exactlyOne = (...columns: AnySQLiteColumn[]) =>
  sql.join(
    columns.map((column) => sql`(${column} is not null)`),
    sql` + `,
  );

export const counterparties = sqliteTable(
  "counterparties",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    kind: text("kind", {
      enum: ["client", "lender", "vendor", "institution", "employee", "owner", "other"],
    }).notNull(),
    name: text("name").notNull(),
    taxId: text("tax_id"),
    email: text("email"),
    bankAccount: text("bank_account"),
    ...auditColumns(),
  },
  (table) => [index("counterparties_kind_name_idx").on(table.kind, table.name)],
);

export const invoices = sqliteTable(
  "invoices",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    counterpartyId: integer("counterparty_id")
      .notNull()
      .references(() => counterparties.id),
    number: text("number"),
    title: text("title").notNull(),
    status: text("status", { enum: ["expected", "issued", "paid", "cancelled"] })
      .notNull()
      .default("issued"),
    source: recordSource(),
    externalRef: text("external_ref"),
    issueDate: date("issue_date"),
    saleDate: date("sale_date"),
    dueDate: date("due_date"),
    expectedDate: date("expected_date"),
    paidOn: date("paid_on"),
    currency: currency(),
    netAmount: money("net_amount").notNull(),
    vatAmount: money("vat_amount").notNull().default(0),
    grossAmount: money("gross_amount").notNull(),
    description: text("description"),
    ...auditColumns(),
  },
  (table) => [
    uniqueIndex("invoices_counterparty_number_unique")
      .on(table.counterpartyId, table.number)
      .where(sql`${table.number} is not null and ${table.deletedAt} is null`),
    index("invoices_status_due_date_idx").on(table.status, table.dueDate),
    check("invoices_amounts_non_negative", sql`${table.netAmount} >= 0 and ${table.vatAmount} >= 0`),
    check("invoices_gross_amount", sql`${table.grossAmount} = ${table.netAmount} + ${table.vatAmount}`),
    check(
      "invoices_number_required",
      sql`${table.status} in ('expected', 'cancelled') or ${table.number} is not null`,
    ),
    check(
      "invoices_dates_required",
      sql`${table.status} = 'expected' or (${table.issueDate} is not null and ${table.dueDate} is not null)`,
    ),
    check("invoices_paid_on", sql`(${table.status} = 'paid') = (${table.paidOn} is not null)`),
  ],
);

export const liabilities = sqliteTable(
  "liabilities",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    kind: text("kind", { enum: ["loan", "installment_purchase", "leasing", "other"] }).notNull(),
    status: text("status", { enum: ["active", "paid_off", "cancelled"] })
      .notNull()
      .default("active"),
    counterpartyId: integer("counterparty_id")
      .notNull()
      .references(() => counterparties.id),
    name: text("name").notNull(),
    source: recordSource(),
    currency: currency(),
    /** The amount typed when the liability was added; what is owed is the schedule's sum. */
    principalAmount: money("principal_amount").notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date"),
    description: text("description"),
    ...auditColumns(),
  },
  (table) => [
    index("liabilities_status_idx").on(table.status),
    check("liabilities_principal_positive", sql`${table.principalAmount} > 0`),
  ],
);

export const liabilityInstallments = sqliteTable(
  "liability_installments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    liabilityId: integer("liability_id")
      .notNull()
      .references(() => liabilities.id),
    seqNo: integer("seq_no").notNull(),
    dueDate: date("due_date").notNull(),
    amount: money("amount").notNull(),
    /** Planned buffer paid with this installment (Y). */
    bufferAmount: money("buffer_amount").notNull().default(0),
    note: text("note"),
    ...auditColumns(),
  },
  (table) => [
    uniqueIndex("liability_installments_seq_unique")
      .on(table.liabilityId, table.seqNo)
      .where(sql`${table.deletedAt} is null`),
    check("liability_installments_seq_positive", sql`${table.seqNo} > 0`),
    check("liability_installments_amount_positive", sql`${table.amount} > 0`),
    check("liability_installments_buffer_non_negative", sql`${table.bufferAmount} >= 0`),
  ],
);

export const liabilityPayments = sqliteTable(
  "liability_payments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    liabilityId: integer("liability_id")
      .notNull()
      .references(() => liabilities.id),
    installmentId: integer("installment_id").references(() => liabilityInstallments.id),
    status: text("status", { enum: ["planned", "confirmed", "cancelled"] })
      .notNull()
      .default("planned"),
    paidOn: date("paid_on").notNull(),
    /** Towards the installments. */
    amount: money("amount").notNull(),
    /** Into the liability's buffer, paid together with the installment. */
    bufferAmount: money("buffer_amount").notNull().default(0),
    confirmedAt: integer("confirmed_at", { mode: "timestamp_ms" }),
    confirmedBy: integer("confirmed_by").references(() => users.id),
    note: text("note"),
    ...auditColumns(),
  },
  (table) => [
    index("liability_payments_liability_paid_on_idx").on(table.liabilityId, table.paidOn),
    check("liability_payments_amount_positive", sql`${table.amount} > 0`),
    check("liability_payments_buffer_non_negative", sql`${table.bufferAmount} >= 0`),
    check(
      "liability_payments_confirmed",
      sql`(${table.status} = 'confirmed') = (${table.confirmedAt} is not null and ${table.confirmedBy} is not null)`,
    ),
  ],
);

/** Money taken out of a liability's buffer; counts at once, cancelled rather than deleted. */
export const liabilityBufferWithdrawals = sqliteTable(
  "liability_buffer_withdrawals",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    liabilityId: integer("liability_id")
      .notNull()
      .references(() => liabilities.id),
    status: text("status", { enum: ["done", "cancelled"] })
      .notNull()
      .default("done"),
    withdrawnOn: date("withdrawn_on").notNull(),
    amount: money("amount").notNull(),
    note: text("note"),
    ...auditColumns(),
  },
  (table) => [
    index("liability_buffer_withdrawals_liability_idx").on(table.liabilityId, table.withdrawnOn),
    check("liability_buffer_withdrawals_amount_positive", sql`${table.amount} > 0`),
  ],
);

/** Seeded categories plus the ones people add from the expense form. */
export const expenseCategories = sqliteTable(
  "expense_categories",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    code: text("code").notNull().unique(),
    name: text("name").notNull(),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    ...auditColumns(),
    // Null only for the categories the migrations seed.
    updatedBy: integer("updated_by").references(() => users.id),
  },
  (table) => [uniqueIndex("expense_categories_name_unique").on(sql`lower(${table.name})`)],
);

export const expenses = sqliteTable(
  "expenses",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    categoryId: integer("category_id")
      .notNull()
      .references(() => expenseCategories.id),
    counterpartyId: integer("counterparty_id").references(() => counterparties.id),
    status: text("status", { enum: ["planned", "paid", "cancelled"] })
      .notNull()
      .default("planned"),
    source: recordSource(),
    externalRef: text("external_ref"),
    title: text("title").notNull(),
    /** Settlement month as `YYYY-MM`. */
    periodMonth: text("period_month"),
    dueDate: date("due_date"),
    paidOn: date("paid_on"),
    currency: currency(),
    amount: money("amount").notNull(),
    description: text("description"),
    ...auditColumns(),
  },
  (table) => [
    index("expenses_category_period_idx").on(table.categoryId, table.periodMonth),
    index("expenses_status_due_date_idx").on(table.status, table.dueDate),
    check("expenses_amount_positive", sql`${table.amount} > 0`),
    check("expenses_paid_on", sql`(${table.status} = 'paid') = (${table.paidOn} is not null)`),
    check(
      "expenses_period_month_format",
      sql`${table.periodMonth} is null or ${table.periodMonth} glob '[0-9][0-9][0-9][0-9]-[0-1][0-9]'`,
    ),
  ],
);

/** One note per invoice, liability or expense; earlier versions live in `audit_log`. */
export const notes = sqliteTable(
  "notes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    invoiceId: integer("invoice_id").references(() => invoices.id),
    liabilityId: integer("liability_id").references(() => liabilities.id),
    expenseId: integer("expense_id").references(() => expenses.id),
    body: text("body").notNull(),
    ...auditColumns(),
  },
  (table) => [
    uniqueIndex("notes_invoice_unique")
      .on(table.invoiceId)
      .where(sql`${table.deletedAt} is null`),
    uniqueIndex("notes_liability_unique")
      .on(table.liabilityId)
      .where(sql`${table.deletedAt} is null`),
    uniqueIndex("notes_expense_unique")
      .on(table.expenseId)
      .where(sql`${table.deletedAt} is null`),
    check(
      "notes_exactly_one_parent",
      sql`${exactlyOne(table.invoiceId, table.liabilityId, table.expenseId)} = 1`,
    ),
  ],
);

export const documents = sqliteTable("documents", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  bucket: text("bucket").notNull(),
  objectKey: text("object_key").notNull(),
  originalFilename: text("original_filename").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  sha256: text("sha256").notNull().unique(),
  origin: text("origin", { enum: ["upload", "email", "invoice_import", "other"] })
    .notNull()
    .default("upload"),
  externalRef: text("external_ref"),
  ...auditColumns(),
});

export const documentLinks = sqliteTable(
  "document_links",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    documentId: integer("document_id")
      .notNull()
      .references(() => documents.id),
    invoiceId: integer("invoice_id").references(() => invoices.id),
    liabilityId: integer("liability_id").references(() => liabilities.id),
    expenseId: integer("expense_id").references(() => expenses.id),
    noteId: integer("note_id").references(() => notes.id),
    ...auditColumns(),
  },
  (table) => [
    index("document_links_document_idx").on(table.documentId),
    check(
      "document_links_exactly_one_target",
      sql`${exactlyOne(table.invoiceId, table.liabilityId, table.expenseId, table.noteId)} = 1`,
    ),
  ],
);

/** Append-only; written only by the audit triggers. */
export const auditLog = sqliteTable(
  "audit_log",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    occurredAt: integer("occurred_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsec') * 1000 as integer))`),
    userId: integer("user_id"),
    tableName: text("table_name").notNull(),
    recordId: integer("record_id").notNull(),
    action: text("action", { enum: ["insert", "update", "delete"] }).notNull(),
    oldData: text("old_data", { mode: "json" }),
    newData: text("new_data", { mode: "json" }),
  },
  (table) => [
    index("audit_log_record_idx").on(table.tableName, table.recordId),
    index("audit_log_user_idx").on(table.userId),
  ],
);

/** Tables whose every change goes to `audit_log`. */
export const auditedTables = [
  counterparties,
  invoices,
  liabilities,
  liabilityInstallments,
  liabilityPayments,
  liabilityBufferWithdrawals,
  expenseCategories,
  expenses,
  notes,
  documents,
  documentLinks,
] as const;
