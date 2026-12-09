import { addPaymentMutation } from "@api/liabilities.api.ts";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { SegmentedControl } from "@/design/Choice.tsx";
import { MoneyField } from "@/design/Field.tsx";
import { Button } from "@/design/ui/button.tsx";
import { DateField } from "../add/formParts.tsx";
import { todayIso } from "../finance/format.ts";
import { ResponsiveSheet } from "../shell/ResponsiveSheet.tsx";

const FORM_ID = "add-payment-form";

export const PaymentSheet = ({
  liabilityId,
  suggestedAmount,
  open,
  onOpenChange,
}: {
  liabilityId: number;
  suggestedAmount: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const mutation = useMutation(addPaymentMutation());
  const [paidOn, setPaidOn] = useState(todayIso());
  const [amount, setAmount] = useState<number | null>(suggestedAmount);
  const [status, setStatus] = useState<"planned" | "confirmed">("confirmed");

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Dodaj wpłatę"
      footer={
        <Button type="submit" form={FORM_ID} size="touch-lg" disabled={!amount || mutation.isPending}>
          Zapisz wpłatę
        </Button>
      }
    >
      <form
        id={FORM_ID}
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!amount) return;
          mutation.mutate(
            { id: liabilityId, payment: { paidOn, amount, status } },
            {
              onSuccess: () => {
                toast.success(status === "confirmed" ? "Wpłata zapisana" : "Wpłata czeka na potwierdzenie");
                onOpenChange(false);
              },
              onError: () => toast.error("Nie udało się zapisać wpłaty"),
            },
          );
        }}
      >
        <MoneyField label="Kwota" required value={amount} onChange={setAmount} />
        <DateField label="Data wpłaty" required value={paidOn} onChange={setPaidOn} />
        <SegmentedControl
          label="Status"
          options={[
            { value: "confirmed", label: "Potwierdzona" },
            { value: "planned", label: "Do potwierdzenia" },
          ]}
          value={status}
          onChange={setStatus}
        />
        <p className="text-xs text-muted-foreground">
          Do salda i bufora liczą się tylko potwierdzone wpłaty.
        </p>
      </form>
    </ResponsiveSheet>
  );
};
