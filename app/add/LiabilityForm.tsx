import { createLiabilityMutation } from "@api/liabilities.api.ts";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { ComboboxValue } from "@/design/Combobox.tsx";
import { MoneyField, TextField } from "@/design/Field.tsx";
import { formatMoney } from "@/design/money.ts";
import { CounterpartyField } from "../counterparties/CounterpartyField.tsx";
import { toCounterpartyRef } from "../counterparties/counterpartyRef.ts";
import { addMonths, countOf, formatDate, liabilityKindLabel, todayIso } from "../finance/format.ts";
import { splitSchedule, summarize } from "../liabilities/scheduleDraft.ts";
import { DateField, type FormProps, SelectField } from "./formParts.tsx";
import { saveErrorMessage } from "./saveError.ts";

type Kind = keyof typeof liabilityKindLabel;

const MAX_INSTALLMENTS = 600;

/** "12 rat po 1 250,00 zł", or "3 raty: 2 po 333,33 zł, ostatnia 333,34 zł" when the split is uneven. */
const installmentsPhrase = (amounts: number[]) => {
  const first = amounts[0]!;
  const last = amounts.at(-1)!;
  if (first === last) return `${countOf(amounts.length, ["rata", "raty", "rat"])} po ${formatMoney(first)}`;
  return `${countOf(amounts.length, ["rata", "raty", "rat"])}: ${amounts.length - 1} po ${formatMoney(first)}, ostatnia ${formatMoney(last)}`;
};

export const LiabilityForm = ({ formId, onPending, onDone }: FormProps) => {
  const navigate = useNavigate();
  const mutation = useMutation(createLiabilityMutation());
  const [kind, setKind] = useState<Kind>("loan");
  const [counterparty, setCounterparty] = useState<ComboboxValue>(null);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState<number | null>(null);
  const [count, setCount] = useState("12");
  const [firstDueDate, setFirstDueDate] = useState(addMonths(todayIso(), 1, 10));
  const [buffer, setBuffer] = useState<number | null>(null);
  const [error, setError] = useState<string>();

  useEffect(() => onPending(mutation.isPending), [mutation.isPending, onPending]);

  const countValue = Number(count);
  const validCount = Number.isInteger(countValue) && countValue >= 1 && countValue <= MAX_INSTALLMENTS;
  const rows =
    amount && validCount && firstDueDate
      ? splitSchedule({
          total: amount,
          count: countValue,
          firstDate: firstDueDate,
          bufferAmount: buffer ?? 0,
        })
      : [];
  const summary = summarize(rows);

  return (
    <form
      id={formId}
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const ref = toCounterpartyRef(counterparty, "lender");
        if (!ref) return setError("Wybierz albo wpisz kredytodawcę.");
        if (!amount) return setError("Podaj kwotę do spłaty.");
        if (!validCount) return setError(`Liczba rat musi być od 1 do ${MAX_INSTALLMENTS}.`);
        setError(undefined);
        mutation.mutate(
          {
            kind,
            counterparty: ref,
            name: name.trim(),
            amount,
            installmentCount: countValue,
            firstDueDate,
            bufferAmount: buffer ?? 0,
          },
          {
            onSuccess: ({ id }) => {
              toast.success("Zobowiązanie dodane razem z harmonogramem");
              onDone();
              void navigate({ to: "/liabilities/$id", params: { id } });
            },
            onError: (failure) => setError(saveErrorMessage(failure)),
          },
        );
      }}
    >
      <SelectField
        label="Rodzaj"
        value={kind}
        onChange={setKind}
        options={(Object.keys(liabilityKindLabel) as Kind[]).map((value) => ({
          value,
          label: liabilityKindLabel[value],
        }))}
      />
      <CounterpartyField label="Kredytodawca" value={counterparty} onChange={setCounterparty} required />
      <TextField
        label="Nazwa"
        required
        placeholder="np. Kredyt na koparkę"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <div className="grid grid-cols-2 gap-3">
        <MoneyField label="Kwota do spłaty" required value={amount} onChange={setAmount} />
        <TextField
          label="Liczba rat"
          inputMode="numeric"
          required
          value={count}
          onChange={(event) => setCount(event.target.value)}
        />
        <DateField label="Pierwsza rata" required value={firstDueDate} onChange={setFirstDueDate} />
        <MoneyField label="Bufor przy racie" value={buffer} onChange={setBuffer} hint="Opcjonalnie" />
      </div>
      {rows.length > 0 && (
        <div className="grid gap-1 rounded-lg border bg-muted/40 px-3 py-2.5 text-sm">
          <p className="font-medium">{installmentsPhrase(rows.map((row) => row.amount))}</p>
          <p className="text-muted-foreground">Ostatnia rata {formatDate(summary.lastDate!)}</p>
          {summary.buffer > 0 && (
            <p className="text-muted-foreground">Planowany bufor łącznie {formatMoney(summary.buffer)}</p>
          )}
          <p className="text-xs text-muted-foreground">Harmonogram możesz potem edytować.</p>
        </div>
      )}
      {error && <p className="text-sm text-expense">{error}</p>}
    </form>
  );
};
