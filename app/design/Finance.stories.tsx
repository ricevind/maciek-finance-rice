import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { ChipGroup, SegmentedControl } from "./Choice.tsx";
import { Combobox, type ComboboxValue } from "./Combobox.tsx";
import { MoneyField, TextField } from "./Field.tsx";
import { LabeledValues } from "./LabeledValues.tsx";
import { ProgressBar, StackedBar } from "./Meter.tsx";
import { formatMoney } from "./money.ts";
import { StatusBadge } from "./StatusBadge.tsx";

const meta: Meta = { title: "Design/Finance", render: () => <></> };
export default meta;

type Story = StoryObj;

export const Badges: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      <StatusBadge tone="negative">Przeterminowana</StatusBadge>
      <StatusBadge tone="neutral">Wystawiona</StatusBadge>
      <StatusBadge tone="outline">Oczekiwana</StatusBadge>
      <StatusBadge tone="positive">Zapłacona</StatusBadge>
      <StatusBadge tone="warning">Plan</StatusBadge>
      <StatusBadge tone="muted">Anulowana</StatusBadge>
    </div>
  ),
};

export const Values: Story = {
  render: () => (
    <LabeledValues
      items={[
        { label: "Bufor", value: formatMoney(520_000), tone: "income", hint: "planowany 4 800,00 zł" },
        { label: "Zaległość", value: formatMoney(500_000), tone: "expense" },
        { label: "Następna rata", value: formatMoney(40_000), hint: "rata 14, 10 gru" },
      ]}
    />
  ),
};

export const Meters: Story = {
  render: () => (
    <div className="grid max-w-sm gap-4">
      <StackedBar
        label="Podział wpływów"
        segments={[
          { label: "Wpłynęło", value: 3, className: "bg-income" },
          { label: "W terminie", value: 5, className: "bg-chart-1" },
          { label: "Po terminie", value: 2, className: "bg-expense" },
        ]}
      />
      <ProgressBar label="Spłacono 40%" value={40} max={100} />
    </div>
  ),
};

const ChoicesDemo = () => {
  const [kind, setKind] = useState<"expense" | "invoice" | "liability">("expense");
  const [filter, setFilter] = useState<"all" | "unpaid" | "overdue">("all");
  return (
    <div className="grid max-w-md gap-4">
      <SegmentedControl
        label="Rodzaj"
        options={[
          { value: "expense", label: "Wydatek" },
          { value: "invoice", label: "Faktura" },
          { value: "liability", label: "Zobowiązanie" },
        ]}
        value={kind}
        onChange={setKind}
      />
      <ChipGroup
        label="Filtr"
        options={[
          { value: "all", label: "Wszystkie" },
          { value: "unpaid", label: "Nieopłacone" },
          { value: "overdue", label: "Przeterminowane" },
        ]}
        value={filter}
        onChange={setFilter}
      />
    </div>
  );
};

export const Choices: Story = { render: () => <ChoicesDemo /> };

const FieldsDemo = () => {
  const [counterparty, setCounterparty] = useState<ComboboxValue>(null);
  const [amount, setAmount] = useState<number | null>(123_450);
  return (
    <div className="grid max-w-sm gap-4">
      <Combobox
        label="Kontrahent"
        items={[
          { id: 1, label: "Budex Sp. z o.o.", hint: "Klient" },
          { id: 2, label: "mBank", hint: "Kredytodawca" },
        ]}
        value={counterparty}
        onChange={setCounterparty}
        createLabel={(name) => `Nowy kontrahent „${name}”`}
        createHint="Nowy kontrahent zostanie dodany razem z zapisem."
      />
      <MoneyField label="Kwota" value={amount} onChange={setAmount} hint={`Wartość: ${amount ?? "brak"}`} />
      <TextField label="Numer" placeholder="FV/12/2026" />
    </div>
  );
};

export const Fields: Story = { render: () => <FieldsDemo /> };
