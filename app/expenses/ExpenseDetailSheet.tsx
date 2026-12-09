import { expenseQuery, payExpenseMutation } from "@api/expenses.api.ts";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { LabeledValues } from "@/design/LabeledValues.tsx";
import { formatMoney } from "@/design/money.ts";
import { StatusBadge } from "@/design/StatusBadge.tsx";
import { Button } from "@/design/ui/button.tsx";
import { DateField } from "../add/formParts.tsx";
import { expenseStatus, formatDate, formatMonth, todayIso } from "../finance/format.ts";
import { NoteCard } from "../notes/NoteCard.tsx";
import { ResponsiveSheet } from "../shell/ResponsiveSheet.tsx";

const route = getRouteApi("/expenses/$id");

export const ExpenseDetailSheet = () => {
  const { id } = route.useParams();
  const navigate = route.useNavigate();
  const { data: expense } = useSuspenseQuery(expenseQuery(id));
  const pay = useMutation(payExpenseMutation());
  const [paying, setPaying] = useState(false);
  const [paidOn, setPaidOn] = useState(todayIso());
  const status = expenseStatus[expense.status];

  return (
    <ResponsiveSheet
      open
      onOpenChange={(open) => {
        if (!open) void navigate({ to: "/expenses", search: (prev) => prev });
      }}
      title={expense.title}
      description={expense.categoryName}
      footer={
        expense.status === "planned" &&
        (paying ? (
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              pay.mutate(
                { id, paidOn },
                {
                  onSuccess: () => {
                    toast.success("Wydatek oznaczony jako zapłacony");
                    setPaying(false);
                  },
                  onError: () => toast.error("Nie udało się zapisać"),
                },
              );
            }}
          >
            <DateField label="Data zapłaty" required value={paidOn} onChange={setPaidOn} />
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" size="touch-lg" onClick={() => setPaying(false)}>
                Anuluj
              </Button>
              <Button type="submit" size="touch-lg" disabled={pay.isPending}>
                Zapisz
              </Button>
            </div>
          </form>
        ) : (
          <Button size="touch-lg" onClick={() => setPaying(true)}>
            Oznacz jako zapłacony
          </Button>
        ))
      }
    >
      <div className="grid gap-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-3xl font-semibold tracking-tight">{formatMoney(expense.amount)}</p>
          <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
        </div>
        <LabeledValues
          items={[
            { label: "Kategoria", value: expense.categoryName },
            { label: "Miesiąc", value: expense.periodMonth ? formatMonth(expense.periodMonth) : "brak" },
            { label: "Kontrahent", value: expense.counterpartyName ?? "brak" },
            expense.status === "paid"
              ? { label: "Zapłacony", value: formatDate(expense.paidOn) }
              : { label: "Termin", value: formatDate(expense.dueDate) },
          ]}
        />
        <NoteCard target={{ expenseId: id }} note={expense.note} />
      </div>
    </ResponsiveSheet>
  );
};
