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
- No interest: no rate, principal or interest split is stored, because nothing is computed from them.
- A new liability gets its schedule at once: the amount split into N monthly installments of `floor(amount / N)`, the remainder on the last, due on the first installment's day of month (clamped to the month's end). The schedule is edited afterwards; older liabilities without one can still create it.
- What is owed is the schedule's sum; `principal_amount` keeps the amount typed when the liability was added (used only without a schedule).
- Each installment has a required amount (X) and a planned buffer (Y).
- A payment has an installment part (`amount`) and a buffer part (`buffer_amount`). It counts once confirmed: `status = confirmed` exactly when `confirmed_at` and `confirmed_by` are set. The buffer part can be set when confirming.
- Installment parts pay the schedule in order; one above an installment covers the following ones.
- The buffer is its own pot: confirmed buffer parts − buffer withdrawals not cancelled. It never reduces what is owed, and a withdrawal cannot exceed it.
- Arrears = installments due by today − confirmed installment parts, when positive.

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
- `worker/finance/liability-balance.ts`: `liabilityBalance` computes paid, remaining, buffer, arrears and the next installment; `bufferBalance` the pot alone.
- `worker/finance/split-schedule.ts`: `splitSchedule`, the starting schedule of a new liability.
