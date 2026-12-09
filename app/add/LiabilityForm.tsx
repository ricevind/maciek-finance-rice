import { createLiabilityMutation } from "@api/liabilities.api.ts";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { ComboboxValue } from "@/design/Combobox.tsx";
import { MoneyField, TextField } from "@/design/Field.tsx";
import { CounterpartyField } from "../counterparties/CounterpartyField.tsx";
import { toCounterpartyRef } from "../counterparties/counterpartyRef.ts";
import { liabilityKindLabel, todayIso } from "../finance/format.ts";
import { DateField, type FormProps, SelectField } from "./formParts.tsx";
import { saveErrorMessage } from "./saveError.ts";

type Kind = keyof typeof liabilityKindLabel;

export const LiabilityForm = ({ formId, onPending, onDone }: FormProps) => {
  const navigate = useNavigate();
  const mutation = useMutation(createLiabilityMutation());
  const [kind, setKind] = useState<Kind>("loan");
  const [counterparty, setCounterparty] = useState<ComboboxValue>(null);
  const [name, setName] = useState("");
  const [principal, setPrincipal] = useState<number | null>(null);
  const [totalToRepay, setTotalToRepay] = useState<number | null>(null);
  const [rate, setRate] = useState("");
  const [startDate, setStartDate] = useState(todayIso());
  const [endDate, setEndDate] = useState("");
  const [error, setError] = useState<string>();

  useEffect(() => onPending(mutation.isPending), [mutation.isPending, onPending]);

  return (
    <form
      id={formId}
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const ref = toCounterpartyRef(counterparty, "lender");
        if (!ref) return setError("Wybierz albo wpisz kredytodawcę.");
        if (!principal) return setError("Podaj kwotę.");
        const rateValue = rate.trim() ? Number(rate.replace(",", ".")) : null;
        if (rateValue !== null && !Number.isFinite(rateValue))
          return setError("Oprocentowanie musi być liczbą.");
        setError(undefined);
        mutation.mutate(
          {
            kind,
            counterparty: ref,
            name: name.trim(),
            principalAmount: principal,
            totalToRepay,
            interestRateBp: rateValue === null ? null : Math.round(rateValue * 100),
            startDate,
            endDate: endDate || null,
          },
          {
            onSuccess: ({ id }) => {
              toast.success("Zobowiązanie dodane. Możesz teraz utworzyć harmonogram.");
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
        <MoneyField label="Kwota zobowiązania" required value={principal} onChange={setPrincipal} />
        <MoneyField
          label="Do spłaty łącznie"
          value={totalToRepay}
          onChange={setTotalToRepay}
          hint="Z odsetkami; puste: suma rat"
        />
      </div>
      <TextField
        label="Oprocentowanie (%)"
        inputMode="decimal"
        placeholder="np. 7,9"
        value={rate}
        onChange={(event) => setRate(event.target.value)}
      />
      <div className="grid grid-cols-2 gap-3">
        <DateField label="Data rozpoczęcia" required value={startDate} onChange={setStartDate} />
        <DateField label="Data zakończenia" value={endDate} onChange={setEndDate} />
      </div>
      {error && <p className="text-sm text-expense">{error}</p>}
    </form>
  );
};
