# First UI design

Status: approved

The first screens of Maciek Finance on top of the [finance data model](2026-12-09-finance-data-model.md): a dashboard, invoices, liabilities with their schedule, expenses, and one "add" sheet for new records. Mobile first, installed as a PWA; the same app widens for desktop.

Mockup (clickable in Play): https://claude.ai/artifact/DJcuaSM6N9hoW7UXYYFkuW

## Goal

Answer three questions at a glance on a phone: who owes the company money (and who is late), what the company must pay soon (installments, ZUS, tax office, salaries), and how each loan stands (left to pay, buffer, next installment). Adding a record takes one sheet and no separate counterparty step.

## Language and look

- UI copy is Polish; amounts in `zł` with a space as thousands separator (`formatMoney` with `pl-PL`). Code, routes and docs stay English.
- Existing tokens and shadcn/ui primitives only (`Card`, `Sheet`, `Dialog`, `Tabs`, `Badge`, `Input`, `Button`). Income uses `text-income`, overdue, arrears and outflows use `text-expense`. Status is always a word in a badge, never colour alone.
- Touch targets ≥ 44 px, primary actions 48 px; nothing on hover only.
- No dot separators between pieces of information. Secondary facts go on their own line, into labelled values, or into a tag (Rata 14/36, ZUS, Faktura).

## Navigation

- **Phone:** bottom tab bar with Pulpit, Faktury, a central **+** (opens the add sheet), Zobowiązania, Wydatki. Detail screens push with a back button; forms open as bottom sheets.
- **Desktop (`lg:`):** left sidebar with the same sections plus Kontrahenci; a **+ Dodaj** button and search in the page header; forms open as side sheets or dialogs.

Routes (TanStack Router, code-based): `/`, `/invoices`, `/invoices/$id`, `/liabilities`, `/liabilities/$id`, `/expenses`, `/expenses/$id`, `/counterparties`. Sheets are local state, not routes.

## Screens

### Pulpit (dashboard)

Income, expenses and long-term liabilities are three separate cards; expenses never mix with loan installments.

- **Wpływy w miesiącu** (one card for income): headline is what is still to receive from invoices due this month or already overdue; a stacked bar and three labelled values split it into **Wpłynęło** (paid this month), **W terminie** (issued, not yet due) and **Po terminie** (computed overdue, with the invoice count). Links to Faktury.
- **Wydatki w miesiącu:** total for the current `period_month`, split into **Zapłacone** and **Do zapłaty**, and one bar per category sorted by amount (Wynagrodzenia, Urząd Skarbowy, Wypłata właściciela, ZUS, Maszyny, Paliwo, Wydatki firmowe). Links to Wydatki.
- **Raty kredytów w miesiącu:** what is left to pay this month across liabilities after buffers, one line per installment (name and date, amount), and how many payments wait for confirmation. Links to Zobowiązania.
- Desktop: the income and expense cards side by side, then the unpaid-invoice table beside the **Zobowiązania długoterminowe** cards (left to pay, progress, buffer or arrears, next installment).

### Faktury (invoices)

- Search by counterparty or number; filter chips: Wszystkie, Nieopłacone, Przeterminowane, Oczekiwane, Zapłacone.
- Row: counterparty, number (or "bez numeru" for expected), due date or days late, gross amount, status badge (Przeterminowana, Wystawiona, Oczekiwana, Zapłacona, Anulowana). A paid row shows days late when it was paid late.
- Header line: count and total of the current filter.
- Detail (sheet on phone, side panel on desktop): fields, **Oznacz jako zapłaconą** (asks for `paid_on`, default today), the note, documents.

### Zobowiązania (liabilities)

- List: one card per liability, as on the desktop dashboard.
- Detail: **Pozostało do spłaty** with progress; **Bufor** (green when positive, "zaległość" in red when negative) with the planned buffer under it; **Wpłacono (potwierdzone)** with unconfirmed count and amount; **Następna rata** with what is left to pay and **Dodaj wpłatę**.
- The record's **Notatka** sits above the tabs (see Notes and documents).
- Tabs: **Raty** (read-only schedule with **Edytuj harmonogram**), **Wpłaty** (payments, confirm or cancel planned ones), **Pliki**.
- No schedule: the summary shows paid and remaining only, and **Utwórz harmonogram** replaces the Raty tab content.
- **Edytuj harmonogram** (full screen): the whole schedule as rows (number, due date, X, buffer Y, state). Changes are a draft until **Zapisz (N)**; closing asks before discarding.
  - Tap a row: **edit sheet** for one installment with date, X, Y, optional principal and interest, a checkbox "apply the amount to following installments", **Usuń** and **Gotowe**.
  - Long-press: selection mode; the action bar changes **Kwota**, **Bufor**, **Daty** (shift by N days or set day of month) or **Usuń** for all selected rows.
  - Changed rows show the old value struck through; the summary on top (total X, planned buffer, last date) shows the difference.
  - Installments with confirmed payments that cover them are locked (padlock); their amount cannot change from here.
  - **Dodaj ratę** at the end of the list.
- **Utwórz harmonogram** sheet: count, first date, amount (X), buffer (Y), day of month; computed last date, totals and a preview of the first rows, then **Utwórz N rat**.

### Wydatki (expenses)

- Month switcher, totals per category (ZUS, Urząd Skarbowy, Wynagrodzenia, Wypłata właściciela, Maszyny, Paliwo, Wydatki firmowe), then rows with status Plan / Zapłacony and **Oznacz jako zapłacony**.

### Add sheet

- Opened from **+** anywhere; segmented control: Wydatek, Faktura, Zobowiązanie (preselected from the current section).
- **Kontrahent:** a text field with autocomplete over existing counterparties (name, kind); the last option is **+ Nowy kontrahent „…”**, which creates the counterparty with the record in one batch. Kind defaults from context (client for an invoice, lender for a liability, vendor for an expense).
- **Kategoria:** like Kontrahent, a text field with autocomplete over active categories (seeded ones included); the last option is **+ Nowa kategoria „…”**, which creates the category with the expense.
- Wydatek: category, counterparty (optional), amount, month, status, due date.
- Faktura: counterparty, status (Oczekiwana / Wystawiona / Zapłacona), number, dates, net, VAT, gross (gross computed from net + VAT, editable).
- Zobowiązanie: kind, lender, name, principal, total to repay, rate, dates; **Utwórz harmonogram** offered after saving.

### Notes and documents

- A record has exactly one note. The detail shows it as **Notatka** with **Edytuj**, the date and author of the last change, and **Historia zmian (N)**, which lists earlier versions from the audit log (read-only).
- Pliki lists linked documents; upload comes with the R2 feature.

## Data model changes

Applied in migrations 0004–0006 on this branch and recorded in the data model spec: one note per record (`kind` and `occurred_on` dropped), category names unique ignoring case, seeded `machines` (Maszyny) and `fuel` (Paliwo). A machine bought on installments or leased is a liability, not an expense.

## PWA

- Web app manifest (name, icons, `display: standalone`, theme colour from tokens) and a service worker that caches the app shell. Data needs the network; offline shows the last loaded screens read-only.
- Safe-area insets for the bottom bar on iPhone.

## Out of scope

- Audit log UI beyond note history, imports, cash-flow forecast, dark-mode tuning beyond the existing tokens, Kontrahenci editing beyond the list.

## Decisions on the open questions

Taken when Michał asked for the implementation (2026-12-09); each can be revisited.

- Re-creating a schedule: **Utwórz harmonogram** is offered only while a liability has no installments. An existing schedule changes through **Edytuj harmonogram**, where installments covered by confirmed payments are locked.
- Salaries: the add sheet works for one expense per employee or one monthly total; nothing in the UI forces either.
- Pulpit shows no net figure (do otrzymania minus raty minus wydatki) until the cash-flow spec.
