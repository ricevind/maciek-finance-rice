# Finance glossary

- **Counterparty** · `counterparties` — a client, lender, vendor, institution, employee or the owner. [→](model.md#rules)
- **Invoice** · `invoices` — income for work done; expected, issued, paid or cancelled. [→](model.md#invoices)
- **Overdue** — an issued invoice past its due date; computed, not stored. [→](model.md#invoices)
- **Liability** · `liabilities` — a loan, installment purchase or leasing being repaid. [→](model.md#liabilities)
- **Installment** · `liability_installments` — one scheduled repayment: amount (X) and planned buffer (Y). [→](model.md#liabilities)
- **Payment** · `liability_payments` — money paid towards a liability; counts once confirmed. [→](model.md#liabilities)
- **Buffer** · `liabilityBalance().buffer` — confirmed payments minus installments due; negative is arrears. [→](model.md#liabilities)
- **Expense** · `expenses` — a major outflow: ZUS, tax office, salaries, owner's draw, company expenses. [→](model.md#expenses)
- **Note** · `notes` — the one free-text note of an invoice, liability or expense; its history is in the audit log. [→](model.md#notes-and-documents)
- **Document** · `documents` — metadata of an original file stored in R2. [→](model.md#notes-and-documents)
- **Zablokowana rata** · `installmentCoverage().locked` — an installment fully covered by confirmed payments; its amount is fixed. [→](api.md#rules)
- **Pulpit** · `/api/dashboard` — the month at a glance: income, expenses and installments, kept apart. [→](api.md#endpoints)
