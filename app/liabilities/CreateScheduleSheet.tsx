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
import { generateSchedule, summarize } from "./scheduleDraft.ts";

const FORM_ID = "create-schedule-form";

/** Bulk-creates the schedule of a liability that has none. */
export const CreateScheduleSheet = ({
  liabilityId,
  open,
  onOpenChange,
}: {
  liabilityId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const mutation = useMutation(saveScheduleMutation());
  const [count, setCount] = useState("12");
  const [firstDate, setFirstDate] = useState(addMonths(todayIso(), 1, 10));
  const [amount, setAmount] = useState<number | null>(null);
  const [buffer, setBuffer] = useState<number | null>(0);
  const [day, setDay] = useState("10");

  const countValue = Math.min(Math.max(Number(count) || 0, 0), 600);
  const dayValue = Math.min(Math.max(Number(day) || 1, 1), 31);
  const rows =
    countValue > 0 && amount && firstDate
      ? generateSchedule({
          count: countValue,
          firstDate,
          amount,
          bufferAmount: buffer ?? 0,
          dayOfMonth: dayValue,
        })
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
          <MoneyField label="Rata (X)" required value={amount} onChange={setAmount} />
          <MoneyField label="Bufor (Y)" value={buffer} onChange={setBuffer} hint="Planowana nadwyżka" />
          <TextField
            label="Dzień miesiąca"
            inputMode="numeric"
            value={day}
            onChange={(event) => setDay(event.target.value)}
            hint="Dla kolejnych rat"
          />
        </div>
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
