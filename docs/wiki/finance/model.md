---
covers:
  - worker/finance/**
---

# Finance model

The company's books: invoices as income, liabilities (loans, installment purchases) with their installments and payments, major expenses, notes with the history of agreements, and source documents. Everyone signed in through Access sees and edits all of it; the [audit log](../platform/database.md#audit-log) records who changed what.

## Invoices

- An invoice is paid in full or not at all: `status = paid` exactly when `paid_on` is set.
- Overdue is computed, never stored: `status = issued` and `due_date` before today.
- An expected invoice (`status = expected`) needs no number or dates.
- Historical invoices are ordinary rows with `source = historical`.

## Liabilities

- Loans, installment purchases and leasing share `liabilities`; `kind` tells them apart.
- The installment schedule is optional. The UI creates it in bulk, then edits single installments.
- Each installment has a required amount (X) and a planned buffer (Y).
- A payment counts once confirmed: `status = confirmed` exactly when `confirmed_at` and `confirmed_by` are set.
- Buffer = confirmed payments − installments due by today; negative is arrears. It covers the following installments, so the next installment shows only what is left to pay.

## Expenses

- Categories are rows in `expense_categories`, seeded with `zus`, `tax_office`, `salary`, `owner_draw`, `company`, `machines`, `fuel`.
- People add categories from the expense form by name; names are unique ignoring ASCII case.
- `status = paid` exactly when `paid_on` is set; `period_month` is `YYYY-MM`.

## Notes and documents

- A record has at most one note, and a note belongs to exactly one invoice, liability or expense. It is edited in place; earlier versions are in the audit log.
- Original files live in Cloudflare R2; `documents` keeps metadata, one row per `sha256`.
- A document links to exactly one invoice, liability, expense or note per `document_links` row; one file can source several records.

## Rules

- Finance rows have no owner and queries do not filter them by user.
- Counterparties are created inline from a name when a loan, invoice or expense is added.
- Amounts are integer minor units with a `currency` (default `PLN`); calendar dates are `YYYY-MM-DD` text.

## Code

- `worker/db/schema.ts`: the finance tables, from `counterparties` to `document_links`.
- `worker/finance/liability-balance.ts`: `liabilityBalance` computes paid, remaining, buffer and the next installment.
