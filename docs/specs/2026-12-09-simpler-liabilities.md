# Simpler liabilities

Status: approved

Adding a long-term liability takes too many fields, and the buffer is mixed up with overpayment. This change amends the [finance data model](2026-12-09-finance-data-model.md) and the [first UI design](2026-12-09-first-ui-design.md):

1. No interest: nothing is computed from rates or the principal/interest split, so the app stops asking for them.
2. The schedule is created with the liability, as amount ÷ number of installments, and stays editable in **Edytuj harmonogram**.
3. The buffer is its own pot: paying an installment can also pay its buffer, and money can be withdrawn from the buffer.

Every change still goes through the trigger-based audit log.

## Adding a liability

The **Zobowiązanie** form in the add sheet has these fields:

| Field                | Required | Default                   |
| -------------------- | -------- | ------------------------- |
| Rodzaj               | yes      | Kredyt                    |
| Kredytodawca         | yes      | (inline create, as today) |
| Nazwa                | yes      |                           |
| Kwota do spłaty      | yes      |                           |
| Liczba rat           | yes      | 12                        |
| Pierwsza rata (date) | yes      | the 10th of next month    |
| Bufor przy racie     | no       | 0                         |

- Gone from the form: **Do spłaty łącznie**, **Oprocentowanie**, **Data rozpoczęcia**, **Data zakończenia**.
- Below the fields a live summary: "12 rat po 1 250,00 zł", the last installment's date, and the planned buffer total when set. No dot separators.
- Saving creates the liability and its whole schedule in one batch, then opens the liability.
- Installment N is due on the first installment's day of month, N−1 months later, clamped to the month's last day (31 Jan, 28 Feb, 31 Mar).
- Amounts: `floor(amount / count)` grosze each; the remainder goes on the last installment, so the schedule always sums to the amount exactly. Example: 1 000,00 zł in 3 installments is 333,33 + 333,33 + 333,34.
- Every installment gets the same planned buffer (Y) from **Bufor przy racie**.

## Schedule

- **Edytuj harmonogram** works as today, minus the optional principal and interest fields in the row sheet.
- The schedule is the source of truth for what is owed: **Do spłaty** = sum of installment amounts. Editing the schedule changes it. The amount typed in the form is kept on the liability as **Kwota zobowiązania** for reference.
- **Utwórz harmonogram** stays only for liabilities without a schedule (none are created that way any more). It asks for the count, first date and buffer, and splits the liability's amount the same way.

## Paying an installment and its buffer

A payment now has two parts: the installment part (`amount`, counts towards the debt) and the buffer part (`buffer_amount`, goes into the buffer).

- **Dodaj wpłatę** sheet: **Kwota raty** (prefilled with what is left on the next installment), a switch **Wpłacono też bufor** with **Kwota bufora** (prefilled with that installment's Y, editable), date, status (Potwierdzona / Do potwierdzenia).
- **Potwierdź** on a planned payment opens a small sheet with the same buffer switch and amount, prefilled from the payment, so the buffer can be marked at confirmation.
- Only confirmed payments count, for the debt and for the buffer, as before.
- An installment payment above what is left still covers the following installments (the coverage and padlock rules do not change).

## Buffer withdrawals

- New action **Wypłać z bufora** on the liability: amount, date, optional note.
- A withdrawal counts at once (no confirmation step), and cannot be larger than the current buffer (the API answers 409).
- A withdrawal is cancelled, not deleted; the cancelled row stays in history.

## Numbers on the liability

- **Bufor** = confirmed buffer parts − withdrawals not cancelled. Never negative. Shown with **planowany** (sum of Y over the schedule) under it.
- **Zaległość** = installments due by today − confirmed installment payments, shown in red only when positive. Today this is the negative "buffer"; it becomes its own value.
- **Pozostało do spłaty** = sum of installments − confirmed installment payments. Buffer parts and withdrawals never change it.
- **Następna rata** and the dashboard's installments of the month are computed from installment payments only, as today.
- Tabs: **Raty**, **Wpłaty** (each payment shows the installment part and, on its own line, "bufor 200,00 zł" when set), **Bufor** (deposits and withdrawals in date order, with **Wypłać z bufora**), **Pliki**.

## Data model changes

One migration, then the audit triggers regenerated for the changed tables (drop and recreate, as in 0006).

- `liabilities`: drop `interest_rate_bp` and `total_to_repay`. Keep `principal_amount` (the typed amount), `start_date` (set to the first installment's date) and `end_date` (left null; the last installment's date is read from the schedule).
- `liability_installments`: drop `principal_amount` and `interest_amount`.
- `liability_payments`: add `buffer_amount` integer not null default 0, check `>= 0`.
- New table `liability_buffer_withdrawals`: `id`, `liability_id`, `status` (`done | cancelled`, default `done`), `withdrawn_on` (date), `amount` (> 0), `note`, audit columns. Audited like every finance table.
- Existing rows keep their values minus the dropped columns. If an existing liability had a `total_to_repay` and no schedule, its remaining amount falls back to `principal_amount`.

## API

- `POST /api/liabilities`: body `kind`, `counterparty`, `name`, `amount`, `installmentCount` (1 to 600), `firstDueDate`, `bufferAmount` (default 0). The server builds the schedule (shared split function, unit tested).
- `PUT /api/liabilities/:id/schedule`: rows without `principalAmount` and `interestAmount`.
- `POST /api/liabilities/:id/payments`: adds `bufferAmount` (default 0).
- `POST /api/liabilities/:id/payments/:paymentId/confirm`: optional body `{ bufferAmount }` that sets the buffer part on confirmation.
- `POST /api/liabilities/:id/buffer-withdrawals` and `POST /api/liabilities/:id/buffer-withdrawals/:withdrawalId/cancel`.
- `GET /api/liabilities/:id` returns `withdrawals`; `balance` gets `buffer` (pot), `arrears`, and keeps `plannedBuffer`.

## Out of scope

- Moving money between the buffer and installments (paying an installment from the buffer). A withdrawal plus a payment records it for now.
- Interest, principal split and amortisation of any kind.

## Open questions (defaults used unless Michał says otherwise)

- Can a withdrawal exceed the buffer? Default: no.
- Do withdrawals need confirmation like payments? Default: no, they count at once.
- Is "Bufor przy racie" the same for every installment at creation? Default: yes, edit single ones in the schedule editor.
