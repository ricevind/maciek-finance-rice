import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import type { CurrentUserEnv } from "../auth/current-user.ts";
import { createDb } from "../db/client.ts";
import { monthBounds, monthOf, today } from "../finance/dates.ts";
import { isoMonth } from "../finance/validation.ts";
import { expenseTotals, monthExpenses } from "../expenses/routes.ts";
import { invoiceDisplay } from "../invoices/invoice-status.ts";
import { paidInvoicesBetween, unpaidInvoicesUntil } from "../invoices/routes.ts";
import { loadLiabilities } from "../liabilities/load.ts";

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export const dashboardRoutes = new Hono<CurrentUserEnv>().get(
  "/",
  zValidator("query", z.object({ month: isoMonth.optional() })),
  async (c) => {
    const day = today();
    const month = c.req.valid("query").month ?? monthOf(day);
    const { first, last } = monthBounds(month);
    const db = createDb(c.env.DB);

    const [unpaid, paid, expenseRows, liabilities] = await Promise.all([
      unpaidInvoicesUntil(db, last),
      paidInvoicesBetween(db, first, last),
      monthExpenses(db, month),
      loadLiabilities(db, day),
    ]);

    const unpaidInvoices = unpaid.map((invoice) => ({ ...invoice, ...invoiceDisplay(invoice, day) }));
    const overdue = unpaidInvoices.filter((invoice) => invoice.displayStatus === "overdue");
    const onTime = unpaidInvoices.filter((invoice) => invoice.displayStatus !== "overdue");

    const active = liabilities.filter((liability) => liability.status === "active");
    const installments = active
      .flatMap((liability) =>
        liability.installments
          .filter((installment) => installment.dueDate >= first && installment.dueDate <= last)
          .map((installment) => ({
            liabilityId: liability.id,
            liabilityName: liability.name,
            installmentId: installment.id,
            seqNo: installment.seqNo,
            dueDate: installment.dueDate,
            amount: installment.amount,
            leftToPay: installment.leftToPay,
          })),
      )
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    return c.json({
      month,
      today: day,
      income: {
        toReceive: sum(unpaidInvoices.map((invoice) => invoice.grossAmount)),
        received: sum(paid.map((invoice) => invoice.grossAmount)),
        onTime: sum(onTime.map((invoice) => invoice.grossAmount)),
        overdue: sum(overdue.map((invoice) => invoice.grossAmount)),
        overdueCount: overdue.length,
        unpaidInvoices,
      },
      expenses: expenseTotals(expenseRows),
      installments: {
        leftToPay: sum(installments.map((installment) => installment.leftToPay)),
        items: installments,
        unconfirmedCount: sum(active.map((liability) => liability.balance.unconfirmedCount)),
      },
      liabilities: active.map(
        ({ installments: _installments, payments: _payments, withdrawals: _withdrawals, ...liability }) =>
          liability,
      ),
    });
  },
);
