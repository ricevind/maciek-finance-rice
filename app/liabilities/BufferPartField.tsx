import { MoneyField } from "@/design/Field.tsx";

/** "Wpłacono też bufor" with its amount; the amount only shows when checked. */
export const BufferPartField = ({
  paid,
  onPaidChange,
  amount,
  onAmountChange,
}: {
  paid: boolean;
  onPaidChange: (paid: boolean) => void;
  amount: number | null;
  onAmountChange: (amount: number | null) => void;
}) => (
  <div className="grid gap-3">
    <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
      <input
        type="checkbox"
        className="size-5"
        checked={paid}
        onChange={(event) => onPaidChange(event.target.checked)}
      />
      Wpłacono też bufor
    </label>
    {paid && <MoneyField label="Kwota bufora" required value={amount} onChange={onAmountChange} />}
  </div>
);
