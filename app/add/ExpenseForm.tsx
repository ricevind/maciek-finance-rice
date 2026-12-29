import { createExpenseMutation, expenseCategoriesQuery } from "@api/expenses.api.ts";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { SegmentedControl } from "@/design/Choice.tsx";
import { Combobox, type ComboboxValue } from "@/design/Combobox.tsx";
import { Field, MoneyField, TextField, inputClassName } from "@/design/Field.tsx";
import { CounterpartyField } from "../counterparties/CounterpartyField.tsx";
import { toCounterpartyRef } from "../counterparties/counterpartyRef.ts";
import { currentMonth, todayIso } from "../finance/format.ts";
import { DateField, type FormProps } from "./formParts.tsx";
import { saveErrorMessage } from "./saveError.ts";

export const ExpenseForm = ({ formId, onPending, onDone }: FormProps) => {
  const { data: categories = [] } = useQuery(expenseCategoriesQuery());
  const mutation = useMutation(createExpenseMutation());
  const [category, setCategory] = useState<ComboboxValue>(null);
  const [counterparty, setCounterparty] = useState<ComboboxValue>(null);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState<number | null>(null);
  const [periodMonth, setPeriodMonth] = useState(currentMonth());
  const [status, setStatus] = useState<"planned" | "paid">("planned");
  const [dueDate, setDueDate] = useState("");
  const [paidOn, setPaidOn] = useState(todayIso());
  const [error, setError] = useState<string>();

  useEffect(() => onPending(mutation.isPending), [mutation.isPending, onPending]);

  const categoryLabel = category ? ("label" in category ? category.label : category.name) : "";

  return (
    <form
      id={formId}
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!category) return setError("Wybierz albo wpisz kategorię.");
        if (!amount) return setError("Podaj kwotę.");
        setError(undefined);
        mutation.mutate(
          {
            category: "id" in category ? { id: category.id } : { name: category.name },
            counterparty: toCounterpartyRef(counterparty, "vendor"),
            title: title.trim() || categoryLabel,
            amount,
            periodMonth,
            status,
            dueDate: dueDate || null,
            paidOn: status === "paid" ? paidOn : null,
          },
          {
            onSuccess: () => {
              toast.success("Wydatek dodany");
              onDone();
            },
            onError: (failure) => setError(saveErrorMessage(failure)),
          },
        );
      }}
    >
      <Combobox
        label="Kategoria"
        required
        placeholder="np. ZUS, Paliwo"
        items={categories.map((item) => ({ id: item.id, label: item.name }))}
        value={category}
        onChange={setCategory}
        createLabel={(name) => `Nowa kategoria „${name}”`}
        createHint="Nowa kategoria zostanie dodana razem z wydatkiem."
      />
      <TextField
        label="Opis"
        placeholder={categoryLabel || "np. ZUS za listopad"}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
      />
      <CounterpartyField label="Kontrahent (opcjonalnie)" value={counterparty} onChange={setCounterparty} />
      <div className="grid grid-cols-2 gap-3">
        <MoneyField label="Kwota" required value={amount} onChange={setAmount} />
        <Field label="Miesiąc rozliczenia">
          {(id) => (
            <input
              id={id}
              type="month"
              required
              value={periodMonth}
              onChange={(event) => setPeriodMonth(event.target.value)}
              className={inputClassName}
            />
          )}
        </Field>
      </div>
      <SegmentedControl
        label="Status"
        options={[
          { value: "planned", label: "Plan" },
          { value: "paid", label: "Zapłacony" },
        ]}
        value={status}
        onChange={setStatus}
      />
      <div className="grid grid-cols-2 gap-3">
        <DateField label="Termin płatności" value={dueDate} onChange={setDueDate} />
        {status === "paid" && <DateField label="Data zapłaty" required value={paidOn} onChange={setPaidOn} />}
      </div>
      {error && <p className="text-sm text-expense">{error}</p>}
    </form>
  );
};
