---
covers:
  - worker/counterparties/**
  - worker/dashboard/**
  - worker/expenses/**
  - worker/invoices/**
  - worker/liabilities/**
  - worker/notes/**
---

# Finance API

The endpoints behind the finance screens: lists, details, adding records with an inline counterparty or category, marking things paid, editing a liability's schedule, the one note per record, and the dashboard summary.

## Endpoints

- `GET /api/dashboard?month=` — income (to receive, received, on time, overdue), expenses of the month by category, installments due in the month after buffers, active liabilities.
- `GET /api/invoices?filter=&q=`, `GET /api/invoices/:id`, `POST /api/invoices`, `POST /api/invoices/:id/pay`.
- `GET /api/expenses?month=`, `GET /api/expenses/:id`, `POST /api/expenses`, `POST /api/expenses/:id/pay`; `GET|POST /api/expense-categories`.
- `GET /api/liabilities`, `GET /api/liabilities/:id`, `POST /api/liabilities`, `PUT /api/liabilities/:id/schedule`, `POST /api/liabilities/:id/payments`, `POST .../payments/:paymentId/confirm|cancel`.
- `PUT /api/notes` (target and body; empty body deletes), `GET /api/notes/:id/history`.
- `GET /api/counterparties`.

## Rules

- "Today" and the current month follow Europe/Warsaw (`worker/finance/dates.ts`).
- A new counterparty (`{ name, kind }`) or category (`{ name }`) is inserted in the same `db.batch` as the record; the record reads its id back with a subquery.
- A category typed by name reuses an existing one ignoring case; a new one gets `code` from the name without diacritics.
- Gross is always net + VAT on the server; the client's gross is never stored.
- The schedule is saved whole: rows are numbered by due date, missing rows are soft-deleted, and renumbered rows are parked above `SEQ_PARKING_OFFSET` first because `seq_no` is unique.
- An installment covered by confirmed payments is locked: it cannot be removed and its amount cannot change (409).
- Only a planned payment can be confirmed or cancelled; only an issued invoice or a planned expense can be marked paid (409 otherwise).
- Liability balances are computed per request from the schedule and payments, never stored.

## Code

- `worker/finance/refs.ts`: `resolveCounterparty`, `resolveCategory`, `categoryCode`.
- `worker/finance/validation.ts`: shared zod pieces (dates, money, refs).
- `worker/liabilities/load.ts`: liabilities with schedule, payments, `liabilityBalance` and `installmentCoverage`.
- `worker/liabilities/schedule.ts`: `diffSchedule` turns the edited schedule into deletes, updates and inserts.
- `worker/notes/note.ts`: `noteFor` and `noteHistory` (from `audit_log`).
- `worker/invoices/invoice-status.ts`: `invoiceDisplay` computes overdue and days late.
