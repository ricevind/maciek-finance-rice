---
covers:
  - app/add/**
  - app/counterparties/**
  - app/dashboard/**
  - app/expenses/**
  - app/finance/**
  - app/invoices/**
  - app/liabilities/**
  - app/notes/**
---

# Finance screens

What people see: Pulpit (the month at a glance), Faktury, Zobowiązania with their schedule, Wydatki and Kontrahenci, plus one add sheet for every new record. The UI is in Polish; code stays English.

## Screens

- **Pulpit** (`/`): three separate cards for income, expenses and loan installments of the month, then unpaid invoices beside the long-term liabilities.
- **Faktury** (`/invoices?filter=&q=`): search, filter chips, count and total; `/invoices/$id` opens the detail as a sheet over the list, with **Oznacz jako zapłaconą**.
- **Zobowiązania** (`/liabilities`, `/liabilities/$id`): balance, buffer, arrears when there is any, next installment and **Dodaj wpłatę** (installment part plus **Wpłacono też bufor**); tabs Raty, Wpłaty (confirm, marking the buffer, or cancel planned ones), Bufor (deposits and withdrawals, **Wypłać z bufora**), Pliki.
- **Edytuj harmonogram**: the whole schedule as a draft. Tap a row to edit it, long-press or **Zaznacz** to change amount, buffer or dates of many; **Zapisz (N)** sends it in one request.
- **Utwórz harmonogram**: only offered while a liability has no installments (older ones); splits its amount evenly.
- **Wydatki** (`/expenses?month=`): month switcher, totals per category, rows; `/expenses/$id` as a sheet with **Oznacz jako zapłacony**.
- **Add sheet** (the **+**): Wydatek, Faktura or Zobowiązanie, preselected from the current section. Zobowiązanie asks only for kind, lender, name, amount, number of installments, first installment date and an optional buffer per installment, and previews the split. Counterparty and category are typed with autocomplete; an unknown name is created with the record.
- **Notatka**: one per record, with **Historia zmian (N)** from the audit log.

## Rules

- Copy is Polish; dates and money format with `pl-PL`, money with a space between thousands (`formatMoney`).
- Status is always a word in a `StatusBadge`; colour only reinforces it.
- No dot separators: use labelled values (`LabeledValues`), separate lines or a natural phrase ("rata 14, 10 gru").
- Sheets are local state or child routes, never full pages; `ResponsiveSheet` is a bottom sheet on a phone and a side sheet from `lg:`.
- Polish plurals go through `countOf` / `plural`.
- Gross on the invoice form is net + VAT; editing gross changes VAT.
- A locked installment (covered by confirmed payments) keeps its amount in every editor action.
- Pulpit shows no net figure for the month until the cash-flow spec.

## Code

- `app/finance/format.ts`: dates, months, plurals, Polish labels and status tones.
- `app/add/AddSheet.tsx`: the add sheet and its three forms.
- `app/liabilities/scheduleDraft.ts`: the editor's draft model (even split, diff, bulk changes, payload).
- `app/liabilities/BufferHistory.tsx`, `WithdrawalSheet.tsx`, `ConfirmPaymentSheet.tsx`: the buffer tab (a withdrawal is cancelled with its X), withdrawals and confirming with the buffer part.
- `app/liabilities/ScheduleEditor.tsx`: the full-screen schedule editor.
- `app/notes/NoteCard.tsx`: note with history.
- `app/counterparties/CounterpartyField.tsx`: counterparty autocomplete with inline create.
