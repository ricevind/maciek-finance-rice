import { invoiceQuery, payInvoiceMutation } from "@api/invoices.api.ts";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { FileIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { LabeledValues } from "@/design/LabeledValues.tsx";
import { formatMoney } from "@/design/money.ts";
import { StatusBadge } from "@/design/StatusBadge.tsx";
import { Button } from "@/design/ui/button.tsx";
import { DateField } from "../add/formParts.tsx";
import { daysLateText, formatDate, invoiceStatus, todayIso } from "../finance/format.ts";
import { NoteCard } from "../notes/NoteCard.tsx";
import { ResponsiveSheet } from "../shell/ResponsiveSheet.tsx";

const route = getRouteApi("/invoices/$id");

export const InvoiceDetailSheet = () => {
  const { id } = route.useParams();
  const navigate = route.useNavigate();
  const { data: invoice } = useSuspenseQuery(invoiceQuery(id));
  const pay = useMutation(payInvoiceMutation());
  const [paying, setPaying] = useState(false);
  const [paidOn, setPaidOn] = useState(todayIso());
  const status = invoiceStatus[invoice.displayStatus];
  const close = () => void navigate({ to: "/invoices", search: (prev) => prev });

  return (
    <ResponsiveSheet
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
      title={invoice.counterpartyName}
      description={invoice.number ?? "Faktura bez numeru"}
      footer={
        invoice.status === "issued" &&
        (paying ? (
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              pay.mutate(
                { id, paidOn },
                {
                  onSuccess: () => {
                    toast.success("Faktura oznaczona jako zapłacona");
                    setPaying(false);
                  },
                  onError: () => toast.error("Nie udało się zapisać"),
                },
              );
            }}
          >
            <DateField label="Data zapłaty" required value={paidOn} onChange={setPaidOn} />
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" size="touch-lg" onClick={() => setPaying(false)}>
                Anuluj
              </Button>
              <Button type="submit" size="touch-lg" disabled={pay.isPending}>
                Zapisz
              </Button>
            </div>
          </form>
        ) : (
          <Button size="touch-lg" onClick={() => setPaying(true)}>
            Oznacz jako zapłaconą
          </Button>
        ))
      }
    >
      <div className="grid gap-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-3xl font-semibold tracking-tight">{formatMoney(invoice.grossAmount)}</p>
          <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
        </div>
        {invoice.daysLate !== null && (
          <p
            className={
              invoice.displayStatus === "overdue" ? "text-sm text-expense" : "text-sm text-muted-foreground"
            }
          >
            {invoice.displayStatus === "overdue"
              ? daysLateText(invoice.daysLate)
              : `Zapłacona ${daysLateText(invoice.daysLate)}`}
          </p>
        )}
        <LabeledValues
          items={[
            { label: "Netto", value: formatMoney(invoice.netAmount) },
            { label: "VAT", value: formatMoney(invoice.vatAmount) },
            ...(invoice.status === "expected"
              ? [{ label: "Oczekiwana", value: formatDate(invoice.expectedDate) }]
              : [
                  { label: "Wystawiona", value: formatDate(invoice.issueDate) },
                  { label: "Termin płatności", value: formatDate(invoice.dueDate) },
                ]),
            ...(invoice.paidOn ? [{ label: "Zapłacona", value: formatDate(invoice.paidOn) }] : []),
          ]}
        />
        {invoice.title !== invoice.number && invoice.title !== "Faktura" && (
          <p className="text-sm">{invoice.title}</p>
        )}
        <NoteCard target={{ invoiceId: id }} note={invoice.note} />
        <section className="grid gap-2" aria-labelledby="invoice-files">
          <h2 id="invoice-files" className="font-medium">
            Pliki
          </h2>
          {invoice.documents.length === 0 ? (
            <p className="text-sm text-muted-foreground">Brak plików. Dodawanie plików pojawi się wkrótce.</p>
          ) : (
            <ul className="grid gap-1">
              {invoice.documents.map((document) => (
                <li key={document.id} className="flex min-h-11 items-center gap-2 text-sm">
                  <FileIcon className="size-4" aria-hidden />
                  {document.filename}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </ResponsiveSheet>
  );
};
