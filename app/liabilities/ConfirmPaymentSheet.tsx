import { confirmPaymentMutation, type Payment } from "@api/liabilities.api.ts";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { LabeledValues } from "@/design/LabeledValues.tsx";
import { formatMoney } from "@/design/money.ts";
import { Button } from "@/design/ui/button.tsx";
import { formatDate } from "../finance/format.ts";
import { ResponsiveSheet } from "../shell/ResponsiveSheet.tsx";
import { BufferPartField } from "./BufferPartField.tsx";
import { bufferPart } from "./bufferPart.ts";

const FORM_ID = "confirm-payment-form";

/** Confirms a planned payment; the buffer part can be marked here. */
export const ConfirmPaymentSheet = ({
  liabilityId,
  payment,
  suggestedBuffer,
  onClose,
}: {
  liabilityId: number;
  payment: Payment;
  /** Used when the payment has no buffer part yet: the next installment's Y. */
  suggestedBuffer: number;
  onClose: () => void;
}) => {
  const mutation = useMutation(confirmPaymentMutation());
  const [bufferPaid, setBufferPaid] = useState(payment.bufferAmount > 0);
  const [buffer, setBuffer] = useState<number | null>(payment.bufferAmount || suggestedBuffer || null);

  return (
    <ResponsiveSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title="Potwierdź wpłatę"
      footer={
        <Button type="submit" form={FORM_ID} size="touch-lg" disabled={mutation.isPending}>
          Potwierdź
        </Button>
      }
    >
      <form
        id={FORM_ID}
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          mutation.mutate(
            { id: liabilityId, paymentId: payment.id, bufferAmount: bufferPart(bufferPaid, buffer) },
            {
              onSuccess: () => {
                toast.success("Wpłata potwierdzona");
                onClose();
              },
              onError: () => toast.error("Nie udało się potwierdzić wpłaty"),
            },
          );
        }}
      >
        <LabeledValues
          items={[
            { label: "Kwota raty", value: formatMoney(payment.amount) },
            { label: "Data wpłaty", value: formatDate(payment.paidOn) },
          ]}
        />
        <BufferPartField
          paid={bufferPaid}
          onPaidChange={setBufferPaid}
          amount={buffer}
          onAmountChange={setBuffer}
        />
      </form>
    </ResponsiveSheet>
  );
};
