import { saveScheduleMutation } from "@api/liabilities.api.ts";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { MoneyField, TextField } from "@/design/Field.tsx";
import { LabeledValues } from "@/design/LabeledValues.tsx";
import { formatMoney } from "@/design/money.ts";
import { Button } from "@/design/ui/button.tsx";
import { DateField } from "../add/formParts.tsx";
import { addMonths, countOf, formatDate, todayIso } from "../finance/format.ts";
import { ResponsiveSheet } from "../shell/ResponsiveSheet.tsx";
import { splitSchedule, summarize } from "./scheduleDraft.ts";

const FORM_ID = "create-schedule-form";

/** Creates the schedule of an older liability that has none, splitting its amount evenly. */
export const CreateScheduleSheet = ({
  liabilityId,
  total,
  open,
  onOpenChange,
}: {
  liabilityId: number;
  /** The liability's amount, split into the installments. */
  total: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const mutation = useMutation(saveScheduleMutation());
  const [count, setCount] = useState("12");
  const [firstDate, setFirstDate] = useState(addMonths(todayIso(), 1, 10));
  const [buffer, setBuffer] = useState<number | null>(0);

  const countValue = Math.min(Math.max(Math.trunc(Number(count)) || 0, 0), 600);
  const rows =
    countValue > 0 && firstDate
      ? splitSchedule({ total, count: countValue, firstDate, bufferAmount: buffer ?? 0 })
      : [];
  const summary = summarize(rows);

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Utwórz harmonogram"
      footer={
        <Button
          type="submit"
          form={FORM_ID}
          size="touch-lg"
          disabled={rows.length === 0 || mutation.isPending}
        >
          {rows.length > 0 ? `Utwórz ${countOf(rows.length, ["ratę", "raty", "rat"])}` : "Utwórz"}
        </Button>
      }
    >
      <form
        id={FORM_ID}
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          mutation.mutate(
            { id: liabilityId, installments: rows },
            {
              onSuccess: () => {
                toast.success("Harmonogram utworzony");
                onOpenChange(false);
              },
              onError: () => toast.error("Nie udało się utworzyć harmonogramu"),
            },
          );
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label="Liczba rat"
            inputMode="numeric"
            required
            value={count}
            onChange={(event) => setCount(event.target.value)}
          />
          <DateField label="Pierwsza rata" required value={firstDate} onChange={setFirstDate} />
          <MoneyField label="Bufor przy racie" value={buffer} onChange={setBuffer} hint="Opcjonalnie" />
        </div>
        <p className="text-sm text-muted-foreground">
          Kwota {formatMoney(total)} podzielona na równe raty, reszta groszy w ostatniej.
        </p>
        {rows.length > 0 && (
          <>
            <LabeledValues
              columns={3}
              items={[
                { label: "Suma rat", value: formatMoney(summary.total) },
                { label: "Planowany bufor", value: formatMoney(summary.buffer) },
                { label: "Ostatnia rata", value: formatDate(summary.lastDate) },
              ]}
            />
            <div className="grid gap-1">
              <p className="text-sm font-medium">Podgląd</p>
              <ol className="divide-y rounded-lg border text-sm">
                {rows.slice(0, 4).map((row, index) => (
                  <li key={row.dueDate} className="flex min-h-10 items-center justify-between gap-2 px-3">
                    <span>
                      Rata {index + 1}, {formatDate(row.dueDate)}
                    </span>
                    <span className="font-medium">{formatMoney(row.amount)}</span>
                  </li>
                ))}
                {rows.length > 4 && (
                  <li className="flex min-h-10 items-center px-3 text-muted-foreground">
                    i {countOf(rows.length - 4, ["kolejna", "kolejne", "kolejnych"])}
                  </li>
                )}
              </ol>
            </div>
          </>
        )}
      </form>
    </ResponsiveSheet>
  );
};
