import { createInvoiceMutation } from "@api/invoices.api.ts";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { SegmentedControl } from "@/design/Choice.tsx";
import type { ComboboxValue } from "@/design/Combobox.tsx";
import { MoneyField, TextField } from "@/design/Field.tsx";
import { CounterpartyField } from "../counterparties/CounterpartyField.tsx";
import { toCounterpartyRef } from "../counterparties/counterpartyRef.ts";
import { addDays, todayIso } from "../finance/format.ts";
import { DateField, type FormProps } from "./formParts.tsx";
import { saveErrorMessage } from "./saveError.ts";

const VAT_RATE = 0.23;

export const InvoiceForm = ({ formId, onPending, onDone }: FormProps) => {
  const mutation = useMutation(createInvoiceMutation());
  const [counterparty, setCounterparty] = useState<ComboboxValue>(null);
  const [status, setStatus] = useState<"expected" | "issued" | "paid">("issued");
  const [number, setNumber] = useState("");
  const [issueDate, setIssueDate] = useState(todayIso());
  const [dueDate, setDueDate] = useState(addDays(todayIso(), 14));
  const [expectedDate, setExpectedDate] = useState("");
  const [paidOn, setPaidOn] = useState(todayIso());
  const [net, setNet] = useState<number | null>(null);
  const [vat, setVat] = useState<number | null>(null);
  const [vatTouched, setVatTouched] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => onPending(mutation.isPending), [mutation.isPending, onPending]);

  const gross = net === null ? null : net + (vat ?? 0);
  const expected = status === "expected";

  return (
    <form
      id={formId}
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const ref = toCounterpartyRef(counterparty, "client");
        if (!ref) return setError("Wybierz albo wpisz kontrahenta.");
        if (net === null) return setError("Podaj kwotę netto.");
        if (!expected && !number.trim()) return setError("Podaj numer faktury.");
        setError(undefined);
        mutation.mutate(
          {
            counterparty: ref,
            status,
            number: number.trim() || null,
            issueDate: expected ? issueDate || null : issueDate,
            dueDate: expected ? dueDate || null : dueDate,
            expectedDate: expected ? expectedDate || null : null,
            paidOn: status === "paid" ? paidOn : null,
            netAmount: net,
            vatAmount: vat ?? 0,
          },
          {
            onSuccess: () => {
              toast.success("Faktura dodana");
              onDone();
            },
            onError: (failure) => setError(saveErrorMessage(failure)),
          },
        );
      }}
    >
      <CounterpartyField value={counterparty} onChange={setCounterparty} required />
      <SegmentedControl
        label="Status"
        options={[
          { value: "expected", label: "Oczekiwana" },
          { value: "issued", label: "Wystawiona" },
          { value: "paid", label: "Zapłacona" },
        ]}
        value={status}
        onChange={setStatus}
      />
      <TextField
        label={expected ? "Numer (opcjonalnie)" : "Numer"}
        required={!expected}
        value={number}
        onChange={(event) => setNumber(event.target.value)}
        placeholder="FV/12/2026"
      />
      <div className="grid grid-cols-2 gap-3">
        {expected ? (
          <DateField label="Oczekiwana data" value={expectedDate} onChange={setExpectedDate} />
        ) : (
          <DateField label="Data wystawienia" required value={issueDate} onChange={setIssueDate} />
        )}
        {!expected && <DateField label="Termin płatności" required value={dueDate} onChange={setDueDate} />}
        {status === "paid" && <DateField label="Data zapłaty" required value={paidOn} onChange={setPaidOn} />}
      </div>
      <div className="grid grid-cols-3 gap-3">
        <MoneyField
          label="Netto"
          required
          value={net}
          onChange={(value) => {
            setNet(value);
            if (!vatTouched) setVat(value === null ? null : Math.round(value * VAT_RATE));
          }}
        />
        <MoneyField
          label="VAT"
          value={vat}
          onChange={(value) => {
            setVatTouched(true);
            setVat(value);
          }}
        />
        <MoneyField
          label="Brutto"
          value={gross}
          onChange={(value) => {
            if (value === null || net === null) return;
            setVatTouched(true);
            setVat(Math.max(value - net, 0));
          }}
          hint="Netto + VAT"
        />
      </div>
      {error && <p className="text-sm text-expense">{error}</p>}
    </form>
  );
};
