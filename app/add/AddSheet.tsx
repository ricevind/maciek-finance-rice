import { useState } from "react";
import { Button } from "@/design/ui/button.tsx";
import { SegmentedControl } from "@/design/Choice.tsx";
import type { AddKind } from "../shell/addSheet.ts";
import { ResponsiveSheet } from "../shell/ResponsiveSheet.tsx";
import { ExpenseForm } from "./ExpenseForm.tsx";
import { InvoiceForm } from "./InvoiceForm.tsx";
import { LiabilityForm } from "./LiabilityForm.tsx";

const kinds: { value: AddKind; label: string }[] = [
  { value: "expense", label: "Wydatek" },
  { value: "invoice", label: "Faktura" },
  { value: "liability", label: "Zobowiązanie" },
];

export const ADD_FORM_ID = "add-record-form";

/** One sheet for every new record, opened from + anywhere. */
export const AddSheet = ({
  kind,
  onKindChange,
  onClose,
}: {
  kind: AddKind | null;
  onKindChange: (kind: AddKind) => void;
  onClose: () => void;
}) => {
  const [pending, setPending] = useState(false);
  return (
    <ResponsiveSheet
      open={kind !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Dodaj"
      footer={
        <Button type="submit" form={ADD_FORM_ID} size="touch-lg" disabled={pending}>
          {pending ? "Zapisywanie…" : "Zapisz"}
        </Button>
      }
    >
      {kind && (
        <div className="grid gap-5">
          <SegmentedControl label="Rodzaj zapisu" options={kinds} value={kind} onChange={onKindChange} />
          {kind === "expense" && <ExpenseForm formId={ADD_FORM_ID} onPending={setPending} onDone={onClose} />}
          {kind === "invoice" && <InvoiceForm formId={ADD_FORM_ID} onPending={setPending} onDone={onClose} />}
          {kind === "liability" && (
            <LiabilityForm formId={ADD_FORM_ID} onPending={setPending} onDone={onClose} />
          )}
        </div>
      )}
    </ResponsiveSheet>
  );
};
