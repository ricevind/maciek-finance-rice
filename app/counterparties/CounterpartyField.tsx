import { counterpartiesQuery } from "@api/counterparties.api.ts";
import { useQuery } from "@tanstack/react-query";
import { Combobox, type ComboboxValue } from "@/design/Combobox.tsx";
import { counterpartyKindLabel } from "../finance/format.ts";

/** Autocomplete over counterparties; a typed name becomes a new one with the record. */
export const CounterpartyField = ({
  label = "Kontrahent",
  value,
  onChange,
  required,
}: {
  label?: string;
  value: ComboboxValue;
  onChange: (value: ComboboxValue) => void;
  required?: boolean;
}) => {
  const { data = [] } = useQuery(counterpartiesQuery());
  return (
    <Combobox
      label={label}
      required={required}
      placeholder="Zacznij pisać nazwę"
      items={data.map((counterparty) => ({
        id: counterparty.id,
        label: counterparty.name,
        hint: counterpartyKindLabel[counterparty.kind],
      }))}
      value={value}
      onChange={onChange}
      createLabel={(name) => `Nowy kontrahent „${name}”`}
      createHint="Nowy kontrahent zostanie dodany razem z zapisem."
    />
  );
};
