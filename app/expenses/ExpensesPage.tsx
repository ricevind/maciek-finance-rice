import { expensesQuery } from "@api/expenses.api.ts";
import { useQuery } from "@tanstack/react-query";
import { getRouteApi, Link, Outlet } from "@tanstack/react-router";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { EmptyState } from "@/design/EmptyState.tsx";
import { LabeledValues } from "@/design/LabeledValues.tsx";
import { formatMoney } from "@/design/money.ts";
import { StatusBadge } from "@/design/StatusBadge.tsx";
import { Button } from "@/design/ui/button.tsx";
import { Card, CardContent } from "@/design/ui/card.tsx";
import { currentMonth, expenseStatus, formatDate, formatMonth, shiftMonth } from "../finance/format.ts";
import { PageHeader } from "../shell/PageHeader.tsx";

const route = getRouteApi("/expenses");

export const ExpensesPage = () => {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const month = search.month ?? currentMonth();
  const { data } = useQuery(expensesQuery(search.month));
  const goTo = (next: string) =>
    void navigate({ search: { month: next === currentMonth() ? undefined : next } });

  return (
    <>
      <PageHeader title="Wydatki" addKind="expense" />
      <div className="grid gap-4">
        <div className="flex items-center justify-between gap-2">
          <Button
            variant="outline"
            size="icon-touch"
            aria-label="Poprzedni miesiąc"
            onClick={() => goTo(shiftMonth(month, -1))}
          >
            <ChevronLeftIcon aria-hidden />
          </Button>
          <p className="text-lg font-medium first-letter:uppercase">{formatMonth(month)}</p>
          <Button
            variant="outline"
            size="icon-touch"
            aria-label="Następny miesiąc"
            onClick={() => goTo(shiftMonth(month, 1))}
          >
            <ChevronRightIcon aria-hidden />
          </Button>
        </div>

        {data && (
          <div className="grid gap-4 lg:grid-cols-[2fr_3fr]">
            <Card>
              <CardContent className="grid gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Razem</p>
                  <p className="text-3xl font-semibold tracking-tight">{formatMoney(data.total)}</p>
                </div>
                <LabeledValues
                  items={[
                    { label: "Zapłacone", value: formatMoney(data.paid), tone: "income" },
                    {
                      label: "Do zapłaty",
                      value: formatMoney(data.toPay),
                      tone: data.toPay ? "expense" : undefined,
                    },
                  ]}
                />
                {data.byCategory.length > 0 && (
                  <ul className="grid divide-y" aria-label="Według kategorii">
                    {data.byCategory.map((category) => (
                      <li
                        key={category.categoryId}
                        className="flex min-h-10 items-center justify-between gap-2 text-sm"
                      >
                        <span>{category.name}</span>
                        <span className="font-medium">{formatMoney(category.amount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            {data.items.length === 0 ? (
              <EmptyState title="Brak wydatków" description="Dodaj wydatek przyciskiem +." />
            ) : (
              <Card size="sm" className="content-start py-0">
                <ul className="divide-y">
                  {data.items.map((expense) => {
                    const status = expenseStatus[expense.status];
                    return (
                      <li key={expense.id}>
                        <Link
                          to="/expenses/$id"
                          params={{ id: expense.id }}
                          search={search}
                          className="grid min-h-16 grid-cols-[1fr_auto] items-center gap-x-3 gap-y-0.5 px-3 py-2.5 hover:bg-muted/40"
                        >
                          <span className="truncate font-medium">{expense.title}</span>
                          <span className="text-right font-semibold">{formatMoney(expense.amount)}</span>
                          <span className="grid min-w-0 text-xs text-muted-foreground">
                            <span className="truncate">{expense.categoryName}</span>
                            <span className="truncate">
                              {expense.status === "paid"
                                ? `zapłacony ${formatDate(expense.paidOn)}`
                                : expense.dueDate
                                  ? `termin ${formatDate(expense.dueDate)}`
                                  : "bez terminu"}
                            </span>
                          </span>
                          <span className="justify-self-end">
                            <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            )}
          </div>
        )}
      </div>
      <Outlet />
    </>
  );
};
