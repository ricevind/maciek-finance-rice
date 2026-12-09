import { addWithdrawalMutation } from "@api/liabilities.api.ts";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { MoneyField, TextField } from "@/design/Field.tsx";
import { formatMoney } from "@/design/money.ts";
import { Button } from "@/design/ui/button.tsx";
import { DateField } from "../add/formParts.tsx";
import { todayIso } from "../finance/format.ts";
import { ResponsiveSheet } from "../shell/ResponsiveSheet.tsx";

const FORM_ID = "buffer-withdrawal-form";

/** Takes money out of the liability's buffer; never more than it holds. */
export const WithdrawalSheet = ({
  liabilityId,
  available,
  open,
  onOpenChange,
}: {
  liabilityId: number;
  /** The current buffer. */
  available: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const mutation = useMutation(addWithdrawalMutation());
  const [amount, setAmount] = useState<number | null>(null);
  const [withdrawnOn, setWithdrawnOn] = useState(todayIso());
  const [note, setNote] = useState("");
  const tooMuch = amount !== null && amount > available;

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Wypłać z bufora"
      description={`W buforze jest ${formatMoney(available)}`}
      footer={
        <Button
          type="submit"
          form={FORM_ID}
          size="touch-lg"
          disabled={!amount || tooMuch || mutation.isPending}
        >
          Zapisz wypłatę
        </Button>
      }
    >
      <form
        id={FORM_ID}
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!amount || tooMuch) return;
          mutation.mutate(
            { id: liabilityId, withdrawal: { amount, withdrawnOn, note: note.trim() || null } },
            {
              onSuccess: () => {
                toast.success("Wypłata z bufora zapisana");
                onOpenChange(false);
              },
              onError: () => toast.error("Nie udało się zapisać wypłaty"),
            },
          );
        }}
      >
        <MoneyField
          label="Kwota"
          required
          value={amount}
          onChange={setAmount}
          error={tooMuch ? `Najwyżej ${formatMoney(available)}` : undefined}
        />
        <DateField label="Data wypłaty" required value={withdrawnOn} onChange={setWithdrawnOn} />
        <TextField
          label="Na co"
          placeholder="Opcjonalnie"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </form>
    </ResponsiveSheet>
  );
};
