import { dashboardQuery } from "@api/dashboard.api.ts";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronRightIcon } from "lucide-react";
import type { ReactNode } from "react";
import { EmptyState } from "@/design/EmptyState.tsx";
import { LabeledValues } from "@/design/LabeledValues.tsx";
import { StackedBar } from "@/design/Meter.tsx";
import { formatMoney } from "@/design/money.ts";
import { StatusBadge } from "@/design/StatusBadge.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/design/ui/card.tsx";
import { countOf, daysLateText, formatDay, formatMonth, invoiceStatus } from "../finance/format.ts";
import { LiabilityCard } from "../liabilities/LiabilityCard.tsx";
import { PageHeader } from "../shell/PageHeader.tsx";

const CardLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className="-mr-2 flex h-11 items-center gap-1 rounded-lg px-2 text-sm text-muted-foreground">
    {children}
    <ChevronRightIcon className="size-4" aria-hidden />
  </Link>
);

export const DashboardPage = () => {
  const { data } = useSuspenseQuery(dashboardQuery());
  const { income, expenses, installments, liabilities } = data;
  const maxCategory = Math.max(...expenses.byCategory.map((category) => category.amount), 1);

  return (
    <>
      <PageHeader title="Pulpit" addKind="expense">
        <p className="text-sm text-muted-foreground first-letter:uppercase">{formatMonth(data.month)}</p>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Wpływy w miesiącu</CardTitle>
            <CardLink to="/invoices">Faktury</CardLink>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Do otrzymania</p>
              <p className="text-3xl font-semibold tracking-tight">{formatMoney(income.toReceive)}</p>
            </div>
            <StackedBar
              label="Podział wpływów"
              segments={[
                { label: "Wpłynęło", value: income.received, className: "bg-income" },
                { label: "W terminie", value: income.onTime, className: "bg-chart-1" },
                { label: "Po terminie", value: income.overdue, className: "bg-expense" },
              ]}
            />
            <dl className="grid gap-2 text-sm">
              {[
                { label: "Wpłynęło", value: income.received, swatch: "bg-income", tone: "text-income" },
                { label: "W terminie", value: income.onTime, swatch: "bg-chart-1", tone: "" },
                {
                  label: `Po terminie (${countOf(income.overdueCount, ["faktura", "faktury", "faktur"])})`,
                  value: income.overdue,
                  swatch: "bg-expense",
                  tone: income.overdue > 0 ? "text-expense" : "",
                },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-2 text-muted-foreground">
                    <span className={`size-2.5 rounded-sm ${row.swatch}`} aria-hidden />
                    {row.label}
                  </dt>
                  <dd className={`font-semibold ${row.tone}`}>{formatMoney(row.value)}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Wydatki w miesiącu</CardTitle>
            <CardLink to="/expenses">Wydatki</CardLink>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Razem</p>
              <p className="text-3xl font-semibold tracking-tight">{formatMoney(expenses.total)}</p>
            </div>
            <LabeledValues
              items={[
                { label: "Zapłacone", value: formatMoney(expenses.paid), tone: "income" },
                {
                  label: "Do zapłaty",
                  value: formatMoney(expenses.toPay),
                  tone: expenses.toPay ? "expense" : undefined,
                },
              ]}
            />
            {expenses.byCategory.length === 0 ? (
              <p className="text-sm text-muted-foreground">Brak wydatków w tym miesiącu.</p>
            ) : (
              <ul className="grid gap-2.5" aria-label="Wydatki według kategorii">
                {expenses.byCategory.map((category) => (
                  <li key={category.categoryId} className="grid gap-1">
                    <div className="flex justify-between gap-2 text-sm">
                      <span className="truncate">{category.name}</span>
                      <span className="font-medium">{formatMoney(category.amount)}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                      <div
                        className="h-full rounded-full bg-chart-1"
                        style={{ width: `${(category.amount / maxCategory) * 100}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Raty kredytów w miesiącu</CardTitle>
            <CardLink to="/liabilities">Zobowiązania</CardLink>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Pozostało do zapłaty</p>
              <p className="text-3xl font-semibold tracking-tight">{formatMoney(installments.leftToPay)}</p>
              <p className="text-xs text-muted-foreground">po uwzględnieniu buforów</p>
            </div>
            {installments.items.length === 0 ? (
              <p className="text-sm text-muted-foreground">Brak rat w tym miesiącu.</p>
            ) : (
              <ul className="grid divide-y">
                {installments.items.map((item) => (
                  <li key={item.installmentId}>
                    <Link
                      to="/liabilities/$id"
                      params={{ id: item.liabilityId }}
                      className="flex min-h-12 items-center justify-between gap-3 py-2"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{item.liabilityName}</span>
                        <span className="block text-xs text-muted-foreground">
                          rata {item.seqNo}, {formatDay(item.dueDate)}
                        </span>
                      </span>
                      {item.leftToPay === 0 ? (
                        <StatusBadge tone="positive">Pokryta</StatusBadge>
                      ) : (
                        <span className="text-sm font-semibold">{formatMoney(item.leftToPay)}</span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {installments.unconfirmedCount > 0 && (
              <p className="text-sm text-muted-foreground">
                {countOf(installments.unconfirmedCount, ["wpłata czeka", "wpłaty czekają", "wpłat czeka"])} na
                potwierdzenie
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[3fr_2fr]">
        <section className="grid content-start gap-3" aria-labelledby="unpaid-heading">
          <div className="flex items-center justify-between">
            <h2 id="unpaid-heading" className="text-lg font-semibold">
              Nieopłacone faktury
            </h2>
            <CardLink to="/invoices">Wszystkie</CardLink>
          </div>
          {income.unpaidInvoices.length === 0 ? (
            <EmptyState
              title="Wszystko opłacone"
              description="Brak faktur czekających na zapłatę w tym miesiącu."
            />
          ) : (
            <Card size="sm" className="py-0">
              <ul className="divide-y">
                {income.unpaidInvoices.map((invoice) => (
                  <li key={invoice.id}>
                    <Link
                      to="/invoices/$id"
                      params={{ id: invoice.id }}
                      className="flex min-h-14 items-center justify-between gap-3 px-3 py-2"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{invoice.counterpartyName}</span>
                        <span className="block text-xs text-muted-foreground">
                          {invoice.daysLate
                            ? daysLateText(invoice.daysLate)
                            : `termin ${invoice.dueDate ? formatDay(invoice.dueDate) : "brak"}`}
                        </span>
                      </span>
                      <span className="grid justify-items-end gap-1">
                        <span className="text-sm font-semibold">{formatMoney(invoice.grossAmount)}</span>
                        <StatusBadge tone={invoiceStatus[invoice.displayStatus].tone}>
                          {invoiceStatus[invoice.displayStatus].label}
                        </StatusBadge>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </section>

        <section className="grid content-start gap-3" aria-labelledby="liabilities-heading">
          <div className="flex items-center justify-between">
            <h2 id="liabilities-heading" className="text-lg font-semibold">
              Zobowiązania długoterminowe
            </h2>
            <CardLink to="/liabilities">Wszystkie</CardLink>
          </div>
          {liabilities.length === 0 ? (
            <EmptyState title="Brak zobowiązań" description="Dodaj kredyt lub zakup na raty przyciskiem +." />
          ) : (
            liabilities.map((liability) => <LiabilityCard key={liability.id} liability={liability} />)
          )}
        </section>
      </div>
    </>
  );
};
