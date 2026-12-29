import type { CounterpartyKind } from "@api/counterparties.api.ts";
import type { ComboboxValue } from "@/design/Combobox.tsx";

export type CounterpartyRef = { id: number } | { name: string; kind: CounterpartyKind };

export const toCounterpartyRef = (value: ComboboxValue, kind: CounterpartyKind): CounterpartyRef | null =>
  value === null ? null : "id" in value ? { id: value.id } : { name: value.name, kind };
