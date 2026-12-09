import { cancelPaymentMutation, confirmPaymentMutation, liabilityQuery } from "@api/liabilities.api.ts";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { LockIcon, PencilIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/design/EmptyState.tsx";
import { LabeledValues } from "@/design/LabeledValues.tsx";
import { ProgressBar } from "@/design/Meter.tsx";
import { formatMoney } from "@/design/money.ts";
import { StatusBadge } from "@/design/StatusBadge.tsx";
import { Button } from "@/design/ui/button.tsx";
import { Card, CardContent } from "@/design/ui/card.tsx";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/design/ui/tabs.tsx";
import {
  countOf,
  formatDate,
  formatRate,
  liabilityKindLabel,
  paymentStatus,
  todayIso,
} from "../finance/format.ts";
import { NoteCard } from "../notes/NoteCard.tsx";
import { PageHeader } from "../shell/PageHeader.tsx";
import { CreateScheduleSheet } from "./CreateScheduleSheet.tsx";
import { bufferValue } from "./bufferValue.ts";
import { installmentState } from "./installmentState.ts";
import { PaymentSheet } from "./PaymentSheet.tsx";
import { ScheduleEditor } from "./ScheduleEditor.tsx";

const route = getRouteApi("/liabilities/$id");

export const LiabilityPage = () => {
  const { id } = route.useParams();
  const { data: liability } = useSuspenseQuery(liabilityQuery(id));
  const [sheet, setSheet] = useState<"payment" | "schedule" | "editor" | null>(null);
  const confirm = useMutation(confirmPaymentMutation());
  const cancel = useMutation(cancelPaymentMutation());
  const { balance } = liability;
  const today = todayIso();
  const hasSchedule = liability.installments.length > 0;
  const next = balance.nextInstallment;

  return (
    <>
      <PageHeader title={liability.name} back={{ to: "/liabilities", label: "Zobowiązania" }}>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <StatusBadge tone="outline">{liabilityKindLabel[liability.kind]}</StatusBadge>
          <span>{liability.counterpartyName}</span>
        </div>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-[2fr_3fr]">
        <div className="grid content-start gap-4">
          <Card>
            <CardContent className="grid gap-4">
              <div className="grid gap-1.5">
                <p className="text-sm text-muted-foreground">Pozostało do spłaty</p>
                <p className="text-3xl font-semibold tracking-tight">
                  {formatMoney(balance.remainingAmount)}
                </p>
                <ProgressBar
                  label={`Spłacono ${formatMoney(balance.paidAmount)} z ${formatMoney(liability.totalToRepay)}`}
                  value={balance.paidAmount}
                  max={liability.totalToRepay}
                />
                <p className="text-xs text-muted-foreground">
                  z {formatMoney(liability.totalToRepay)} łącznie
                </p>
              </div>
              <LabeledValues
                items={[
                  {
                    ...bufferValue(balance.buffer),
                    ...(balance.plannedBuffer !== null
                      ? { hint: `planowany ${formatMoney(balance.plannedBuffer)}` }
                      : {}),
                  },
                  {
                    label: "Wpłacono (potwierdzone)",
                    value: formatMoney(balance.paidAmount),
                    hint:
                      balance.unconfirmedCount > 0
                        ? `${countOf(balance.unconfirmedCount, ["niepotwierdzona", "niepotwierdzone", "niepotwierdzonych"])} na ${formatMoney(balance.unconfirmedAmount)}`
                        : undefined,
                  },
                  { label: "Kwota zobowiązania", value: formatMoney(liability.principalAmount) },
                  { label: "Oprocentowanie", value: formatRate(liability.interestRateBp) },
                ]}
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="grid gap-3">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm text-muted-foreground">Następna rata</p>
                {next && (
                  <p className="text-sm text-muted-foreground">
                    rata {next.seqNo}, {formatDate(next.dueDate)}
                  </p>
                )}
              </div>
              <p className="text-2xl font-semibold">{next ? formatMoney(next.leftToPay) : "brak"}</p>
              {next && next.leftToPay > 0 && (
                <p className="text-xs text-muted-foreground">zostało do zapłaty po buforze</p>
              )}
              <Button size="touch-lg" onClick={() => setSheet("payment")}>
                <PlusIcon aria-hidden />
                Dodaj wpłatę
              </Button>
            </CardContent>
          </Card>

          <NoteCard target={{ liabilityId: id }} note={liability.note} />
        </div>

        <Tabs defaultValue="installments">
          <TabsList className="h-11! w-full">
            <TabsTrigger value="installments">Raty</TabsTrigger>
            <TabsTrigger value="payments">Wpłaty</TabsTrigger>
            <TabsTrigger value="files">Pliki</TabsTrigger>
          </TabsList>

          <TabsContent value="installments" className="grid content-start gap-3 pt-2">
            {hasSchedule ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm text-muted-foreground">
                    {countOf(liability.installments.length, ["rata", "raty", "rat"])}
                  </p>
                  <Button variant="outline" size="touch" onClick={() => setSheet("editor")}>
                    <PencilIcon aria-hidden />
                    Edytuj harmonogram
                  </Button>
                </div>
                <Card size="sm" className="py-0">
                  <ol className="divide-y">
                    {liability.installments.map((installment) => {
                      const state = installmentState(installment, today);
                      return (
                        <li
                          key={installment.id}
                          className="grid min-h-14 grid-cols-[1fr_auto] items-center gap-x-3 px-3 py-2"
                        >
                          <span className="flex items-center gap-1.5 font-medium">
                            {installment.locked && (
                              <LockIcon className="size-3.5 text-muted-foreground" aria-label="Zablokowana" />
                            )}
                            Rata {installment.seqNo}
                          </span>
                          <span className="text-right font-semibold">{formatMoney(installment.amount)}</span>
                          <span className="text-xs text-muted-foreground">
                            {formatDate(installment.dueDate)}
                            {installment.bufferAmount > 0 &&
                              `, bufor ${formatMoney(installment.bufferAmount)}`}
                          </span>
                          <span className="justify-self-end">
                            <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                </Card>
              </>
            ) : (
              <EmptyState
                title="Brak harmonogramu"
                description="Saldo pokazuje tylko wpłaty i to, co zostało. Utwórz harmonogram, aby śledzić raty i bufor."
                action={
                  <Button size="touch-lg" onClick={() => setSheet("schedule")}>
                    Utwórz harmonogram
                  </Button>
                }
              />
            )}
          </TabsContent>

          <TabsContent value="payments" className="grid content-start gap-3 pt-2">
            {liability.payments.length === 0 ? (
              <EmptyState title="Brak wpłat" description="Dodaj pierwszą wpłatę." />
            ) : (
              <Card size="sm" className="py-0">
                <ul className="divide-y">
                  {[...liability.payments].reverse().map((payment) => {
                    const status = paymentStatus[payment.status];
                    return (
                      <li key={payment.id} className="grid gap-2 px-3 py-2.5">
                        <div className="grid grid-cols-[1fr_auto] items-center gap-x-3">
                          <span className="font-semibold">{formatMoney(payment.amount)}</span>
                          <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
                          <span className="text-xs text-muted-foreground">{formatDate(payment.paidOn)}</span>
                        </div>
                        {payment.status === "planned" && (
                          <div className="grid grid-cols-2 gap-2">
                            <Button
                              variant="outline"
                              size="touch"
                              disabled={cancel.isPending}
                              onClick={() =>
                                cancel.mutate(
                                  { id, paymentId: payment.id },
                                  { onSuccess: () => toast.success("Wpłata anulowana") },
                                )
                              }
                            >
                              Anuluj
                            </Button>
                            <Button
                              size="touch"
                              disabled={confirm.isPending}
                              onClick={() =>
                                confirm.mutate(
                                  { id, paymentId: payment.id },
                                  { onSuccess: () => toast.success("Wpłata potwierdzona") },
                                )
                              }
                            >
                              Potwierdź
                            </Button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="files" className="pt-2">
            <EmptyState
              title="Brak plików"
              description="Dodawanie plików (umowy, harmonogramy z banku) pojawi się wkrótce."
            />
          </TabsContent>
        </Tabs>
      </div>

      <PaymentSheet
        key={sheet === "payment" ? "open" : "closed"}
        liabilityId={id}
        suggestedAmount={next?.leftToPay || null}
        open={sheet === "payment"}
        onOpenChange={(open) => setSheet(open ? "payment" : null)}
      />
      <CreateScheduleSheet
        liabilityId={id}
        open={sheet === "schedule"}
        onOpenChange={(open) => setSheet(open ? "schedule" : null)}
      />
      {sheet === "editor" && (
        <ScheduleEditor
          liabilityId={id}
          installments={liability.installments}
          onClose={() => setSheet(null)}
        />
      )}
    </>
  );
};
