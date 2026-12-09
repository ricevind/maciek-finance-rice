# Finance data model

Status: approved

The D1 schema for the company's money: invoices (income), long-term liabilities (loans, installment purchases), major expenses, notes with the history of agreements, source documents in R2, and an audit log of every change.

## Goal

Maciek Finance tracks the balance between income, expenses and debts of one company. This spec defines the tables and the rules the database enforces. API routes and UI are separate specs; this one names only the UI behaviour the model must support.

## Scope change: shared data

Every person who passes Access sees and edits all finance data. Finance rows have no owner column and queries do not filter by `userId`. The vision's "Private by default" principle and review.md's scoping check change accordingly:

- `vision.md`: "**Shared company books.** Everyone signed in through Access sees and edits the same data; the audit log records who changed what."
- `review.md`: the scoping check applies to per-user tables (`users`, `user_identities`); finance tables are shared, and every write to them carries `updatedBy = c.var.userId`.

## Conventions

- **Ids:** `integer` autoincrement, as in `users`.
- **Money:** integer minor units (grosze) in `*_amount` columns, plus `currency` text (ISO 4217, default `PLN`).
- **Calendar dates** (due date, paid on, issue date): `text` `YYYY-MM-DD`. **Instants** (`created_at`, `updated_at`, `deleted_at`, `confirmed_at`): `integer` Unix milliseconds.
- **Audit columns** on every finance table: `created_at`, `updated_at`, `updated_by` (→ `users.id`, not null), `deleted_at` (soft delete).
- **Source:** `source` is `manual | historical | import`; `external_ref` holds an outside id (mail Message-ID, KSeF number) for import deduplication.

## Tables

### counterparties

Clients, lenders, vendors, institutions (ZUS, tax office), employees, the owner.
`kind` (`client | lender | vendor | institution | employee | owner | other`), `name`, `tax_id` (NIP, optional), `email`, `bank_account`.

The UI has no separate step for counterparties: adding a loan, invoice or expense takes a name with autocomplete, and a new name creates the counterparty in the same batch.

### invoices (income)

`counterparty_id`, `number` (null while expected), `title`, `status` (`expected | issued | paid | cancelled`), `source`, `external_ref`, `issue_date`, `sale_date`, `due_date`, `expected_date`, `paid_on`, `currency`, `net_amount`, `vat_amount`, `gross_amount`, `description`.

- An invoice is paid in full or not at all; there are no partial payments. `status = paid` ⇔ `paid_on` is set.
- **Overdue** is computed, never stored: `status = issued AND due_date < today`. Days late for a paid invoice: `paid_on − due_date`.
- An **expected** invoice (one that is to come, from an agreement) needs no number or dates; notes record the agreements around it.
- **Historical** invoices are ordinary rows with `source = historical`.
- Unique `(counterparty_id, number)` where `number` is set.

### liabilities

Loans and installment purchases share one table.
`kind` (`loan | installment_purchase | leasing | other`), `status` (`active | paid_off | cancelled`), `counterparty_id`, `name`, `source`, `currency`, `principal_amount`, `total_to_repay` (optional), `interest_rate_bp` (basis points, optional), `start_date`, `end_date`, `description`.

### liability_installments (optional schedule)

`liability_id`, `seq_no`, `due_date`, `amount` (required installment, X), `buffer_amount` (planned extra, Y, default 0), `principal_amount`, `interest_amount` (optional), `note`.

- A liability works without a schedule.
- The UI creates a schedule in bulk (count, amount, buffer, day of month, first date), then edits single installments (amount, buffer, date, note).
- Unique `(liability_id, seq_no)` among rows not deleted.

### liability_payments

`liability_id`, `installment_id` (optional: which installment it pays), `status` (`planned | confirmed | cancelled`), `paid_on`, `amount`, `confirmed_at`, `confirmed_by`, `note`.

- A payment counts only once confirmed: `status = confirmed` ⇔ `confirmed_at` and `confirmed_by` are set.
- A payment can exceed the installment (X + Y). For a liability with a schedule:
  - **buffer** = sum of confirmed payments − sum of `amount` (X) of installments due by today. Positive is a buffer, negative is arrears.
  - **planned buffer** = sum of `buffer_amount` (Y) over the schedule.
  - **next installment** = the first installment, by `seq_no`, whose running total of X exceeds confirmed payments; **left to pay** = that running total − confirmed payments, capped at its X. The buffer covers following installments automatically.
  - Unconfirmed payments (count, amount) are shown next to the buffer.
- Without a schedule: paid = confirmed payments; remaining = `total_to_repay` (or `principal_amount`) − paid.

### expense_categories

`id`, `code` (unique), `name`, `active`; `updated_by` is null only for seeded rows. Seeded: `zus` (ZUS), `tax_office` (Urząd Skarbowy), `salary` (employee salaries), `owner_draw` (owner's draw for living), `company` (general company expenses), `machines` (Maszyny), `fuel` (Paliwo). New categories are rows, not migrations: the expense form creates one from a typed name, with `code` derived from it. Names are unique ignoring ASCII case.

### expenses

`category_id`, `counterparty_id` (optional), `status` (`planned | paid | cancelled`), `source`, `external_ref`, `title`, `period_month` (`YYYY-MM`), `due_date`, `paid_on`, `currency`, `amount`, `description`. `status = paid` ⇔ `paid_on` is set.

### notes

`invoice_id`, `liability_id`, `expense_id` (exactly one set), `body`.

A record has at most one note (unique per parent among rows not deleted). The note is edited in place; earlier versions are in the audit log. (Amended 2026-12-09 with the first UI design: `kind` and `occurred_on` dropped.)

### documents and document_links

Original files (invoice PDFs, `.eml` mails, loan agreement scans) live in Cloudflare R2; D1 keeps metadata.

- `documents`: `bucket`, `object_key`, `original_filename`, `mime_type`, `size_bytes`, `sha256` (unique: one file is stored once), `origin` (`upload | email | invoice_import | other`), `external_ref`.
- `document_links`: `document_id` and exactly one of `invoice_id`, `liability_id`, `expense_id`, `note_id`. One file can source several records (a mail with two invoices).
- The R2 bucket and binding come with the import or upload feature, not with this spec.

### audit_log

`id`, `occurred_at` (ms), `user_id`, `table_name`, `record_id`, `action` (`insert | update | delete`), `old_data`, `new_data` (JSON text of the whole row).

## Audit rules

The database writes the audit log through SQLite triggers; application code never inserts into it.

- Every finance table has `AFTER INSERT` and `AFTER UPDATE` triggers that copy the row as `json_object(...)` into `audit_log`, with `user_id = NEW.updated_by`.
- A soft delete (setting `deleted_at`) is logged as `delete`. Hard `DELETE` on finance tables aborts.
- `BEFORE UPDATE` aborts when `updated_at` does not change, so no write can skip naming its author. A shared Drizzle helper sets `updatedAt` and `updatedBy` from `c.var.userId` on every insert and update.
- `audit_log` is append-only: `UPDATE` and `DELETE` on it abort.
- Triggers are generated from `worker/db/schema.ts` by a script into a custom `drizzle-kit` migration, so a new column appears in the audit JSON after regenerating. A test fails when a finance table lacks its triggers or its JSON misses a column.
- No audit UI yet.

Why triggers on D1: D1 has no session variables, so the author travels in `updated_by`. A prototype in SQLite 3.53 confirmed insert, update and soft-delete logging and the three aborts.

## Out of scope (future specs)

- Current balance of assets and expenses; cash-flow forecast from expected invoices, upcoming installments and planned expenses.
- Imports through MCP: existing mails and invoices (PDF, KSeF) into rows with `source = import`, originals into R2.
- Audit log UI.
- Multi-currency conversion.

## Open questions

- Salaries: one expense per employee (counterparty `employee`), or one monthly total?
