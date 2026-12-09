import { type Installment, saveScheduleMutation } from "@api/liabilities.api.ts";
import { useMutation } from "@tanstack/react-query";
import { CheckIcon, ListChecksIcon, LockIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { SegmentedControl } from "@/design/Choice.tsx";
import { MoneyField, TextField } from "@/design/Field.tsx";
import { formatMoney } from "@/design/money.ts";
import { StatusBadge } from "@/design/StatusBadge.tsx";
import { Button } from "@/design/ui/button.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/design/ui/dialog.tsx";
import { Sheet, SheetContent, SheetTitle } from "@/design/ui/sheet.tsx";
import { cn } from "@/design/utils.ts";
import { DateField } from "../add/formParts.tsx";
import { countOf, formatDate } from "../finance/format.ts";
import { ResponsiveSheet } from "../shell/ResponsiveSheet.tsx";
import { useIsDesktop } from "../shell/useMediaQuery.ts";
import {
  changeCount,
  changedFields,
  type DraftRow,
  isChanged,
  newRowAfter,
  originalSummary,
  setDayOfMonth,
  shiftDates,
  sortRows,
  summarize,
  toDraft,
  toScheduleInput,
  withAmount,
} from "./scheduleDraft.ts";

const LONG_PRESS_MS = 450;

type BulkAction = "amount" | "buffer" | "dates";

const Diff = ({
  now,
  before,
  format,
}: {
  now: number;
  before: number;
  format: (value: number) => string;
}) => (
  <span className="grid">
    <span className="font-semibold">{format(now)}</span>
    {now !== before && <span className="text-xs text-muted-foreground line-through">{format(before)}</span>}
  </span>
);

/**
 * The whole schedule as a draft: tap a row to edit it, long-press (or "Zaznacz")
 * to select rows for bulk changes. Nothing is saved until "Zapisz".
 */
export const ScheduleEditor = ({
  liabilityId,
  installments,
  onClose,
}: {
  liabilityId: number;
  installments: Installment[];
  onClose: () => void;
}) => {
  const desktop = useIsDesktop();
  const save = useMutation(saveScheduleMutation());
  const [rows, setRows] = useState<DraftRow[]>(() => toDraft(installments));
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<string | null>(null);
  const [bulk, setBulk] = useState<BulkAction | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const pressTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const longPressed = useRef(false);

  const changes = changeCount(rows);
  const now = summarize(rows);
  const before = originalSummary(rows);
  const keptRows = rows.filter((row) => !row.deleted);

  const update = (keys: Set<string>, change: (row: DraftRow) => DraftRow) =>
    setRows((current) => sortRows(current.map((row) => (keys.has(row.key) ? change(row) : row))));

  const toggle = (key: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      if (next.size === 0) setSelecting(false);
      return next;
    });

  const stopSelecting = () => {
    setSelecting(false);
    setSelected(new Set());
  };

  const requestClose = () => (changes > 0 ? setConfirmDiscard(true) : onClose());

  const removeSelected = () => {
    const lockedCount = rows.filter((row) => selected.has(row.key) && row.locked).length;
    setRows((current) =>
      current
        .filter((row) => !(selected.has(row.key) && row.id === undefined))
        .map((row) => (selected.has(row.key) && !row.locked ? { ...row, deleted: true } : row)),
    );
    if (lockedCount > 0)
      toast(`${countOf(lockedCount, ["zapłacona rata", "zapłacone raty", "zapłaconych rat"])} bez zmian`);
    stopSelecting();
  };

  const editingRow = rows.find((row) => row.key === editing) ?? null;

  return (
    <Sheet open onOpenChange={(open) => !open && requestClose()}>
      <SheetContent
        side={desktop ? "right" : "bottom"}
        showCloseButton={false}
        className={cn("gap-0", desktop ? "w-full sm:max-w-2xl" : "h-dvh max-h-dvh")}
      >
        <header className="flex items-center gap-2 border-b px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
          <Button variant="ghost" size="icon-touch" aria-label="Zamknij" onClick={requestClose}>
            <XIcon aria-hidden />
          </Button>
          <SheetTitle className="flex-1 text-lg">Edytuj harmonogram</SheetTitle>
          <Button
            size="touch"
            disabled={changes === 0 || save.isPending}
            onClick={() =>
              save.mutate(
                { id: liabilityId, installments: toScheduleInput(rows) },
                {
                  onSuccess: () => {
                    toast.success("Harmonogram zapisany");
                    onClose();
                  },
                  onError: () =>
                    toast.error("Nie udało się zapisać. Zapłaconej raty nie można usunąć ani zmienić kwoty."),
                },
              )
            }
          >
            Zapisz ({changes})
          </Button>
        </header>

        <dl className="grid grid-cols-3 gap-3 border-b px-4 py-3 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">Suma rat</dt>
            <dd>
              <Diff now={now.total} before={before.total} format={formatMoney} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Planowany bufor</dt>
            <dd>
              <Diff now={now.buffer} before={before.buffer} format={formatMoney} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Ostatnia rata</dt>
            <dd className="grid">
              <span className="font-semibold">{formatDate(now.lastDate)}</span>
              {now.lastDate !== before.lastDate && (
                <span className="text-xs text-muted-foreground line-through">
                  {formatDate(before.lastDate)}
                </span>
              )}
            </dd>
          </div>
        </dl>

        <div className="flex min-h-14 items-center gap-2 border-b px-4 py-2">
          {selecting ? (
            <>
              <span className="mr-auto text-sm font-medium">Zaznaczone: {selected.size}</span>
              <Button variant="ghost" size="touch" onClick={stopSelecting}>
                Anuluj
              </Button>
            </>
          ) : (
            <>
              <span className="mr-auto text-sm text-muted-foreground">
                Dotknij raty, aby ją zmienić. Przytrzymaj, aby zaznaczyć kilka.
              </span>
              <Button variant="outline" size="touch" onClick={() => setSelecting(true)}>
                <ListChecksIcon aria-hidden />
                Zaznacz
              </Button>
            </>
          )}
        </div>

        <ol className="flex-1 divide-y overflow-y-auto" aria-label="Raty">
          {rows.map((row) => {
            const seq = keptRows.indexOf(row) + 1;
            const changed = changedFields(row);
            const isSelected = selected.has(row.key);
            return (
              <li key={row.key}>
                <button
                  type="button"
                  aria-pressed={selecting ? isSelected : undefined}
                  disabled={row.deleted && !selecting}
                  onPointerDown={() => {
                    longPressed.current = false;
                    pressTimer.current = setTimeout(() => {
                      longPressed.current = true;
                      setSelecting(true);
                      toggle(row.key);
                    }, LONG_PRESS_MS);
                  }}
                  onPointerUp={() => clearTimeout(pressTimer.current)}
                  onPointerLeave={() => clearTimeout(pressTimer.current)}
                  onContextMenu={(event) => event.preventDefault()}
                  onClick={() => {
                    if (longPressed.current) return;
                    if (selecting) toggle(row.key);
                    else setEditing(row.key);
                  }}
                  className={cn(
                    "grid min-h-16 w-full grid-cols-[2.5rem_1fr_auto] items-center gap-3 px-4 py-2 text-left select-none",
                    isSelected && "bg-accent",
                    row.deleted && "opacity-60",
                  )}
                >
                  <span className="flex items-center justify-center">
                    {selecting ? (
                      <span
                        className={cn(
                          "flex size-6 items-center justify-center rounded-md border",
                          isSelected && "border-primary bg-primary text-primary-foreground",
                        )}
                      >
                        {isSelected && <CheckIcon className="size-4" aria-hidden />}
                      </span>
                    ) : row.locked ? (
                      <span className="grid justify-items-center text-sm text-muted-foreground">
                        {seq}
                        <LockIcon className="size-3.5" aria-label="Zapłacona, kwota zablokowana" />
                      </span>
                    ) : (
                      <span className="text-sm text-muted-foreground">{row.deleted ? "" : seq}</span>
                    )}
                  </span>
                  <span className={cn("grid min-w-0", row.deleted && "line-through")}>
                    <span className="font-medium">
                      {formatDate(row.dueDate)}
                      {changed.includes("dueDate") && row.original && (
                        <span className="ml-2 text-xs font-normal text-muted-foreground line-through">
                          {formatDate(row.original.dueDate)}
                        </span>
                      )}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      bufor {formatMoney(row.bufferAmount)}
                      {changed.includes("bufferAmount") && row.original && (
                        <span className="ml-1 line-through">{formatMoney(row.original.bufferAmount)}</span>
                      )}
                    </span>
                  </span>
                  <span className="grid justify-items-end gap-1">
                    <span className={cn("font-semibold", row.deleted && "line-through")}>
                      {formatMoney(row.amount)}
                    </span>
                    {changed.includes("amount") && row.original ? (
                      <span className="text-xs text-muted-foreground line-through">
                        {formatMoney(row.original.amount)}
                      </span>
                    ) : row.deleted ? (
                      <StatusBadge tone="negative">Usunięta</StatusBadge>
                    ) : !row.original ? (
                      <StatusBadge tone="outline">Nowa</StatusBadge>
                    ) : isChanged(row) ? (
                      <StatusBadge tone="warning">Zmieniona</StatusBadge>
                    ) : null}
                  </span>
                </button>
                {row.deleted && !selecting && (
                  <div className="px-4 pb-2">
                    <Button
                      variant="outline"
                      size="touch"
                      onClick={() =>
                        update(new Set([row.key]), (current) => ({ ...current, deleted: false }))
                      }
                    >
                      Przywróć
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
          <li className="p-4">
            <Button
              variant="outline"
              size="touch-lg"
              className="w-full"
              onClick={() => setRows((current) => sortRows([...current, newRowAfter(current)]))}
            >
              <PlusIcon aria-hidden />
              Dodaj ratę
            </Button>
          </li>
        </ol>

        {selecting && selected.size > 0 && (
          <div className="grid grid-cols-4 gap-2 border-t p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            <Button variant="outline" size="touch-lg" onClick={() => setBulk("amount")}>
              Kwota
            </Button>
            <Button variant="outline" size="touch-lg" onClick={() => setBulk("buffer")}>
              Bufor
            </Button>
            <Button variant="outline" size="touch-lg" onClick={() => setBulk("dates")}>
              Daty
            </Button>
            <Button variant="destructive" size="touch-lg" onClick={removeSelected}>
              Usuń
            </Button>
          </div>
        )}

        {editingRow && (
          <RowEditSheet
            row={editingRow}
            seq={keptRows.indexOf(editingRow) + 1}
            onClose={() => setEditing(null)}
            onSave={(next, applyToFollowing) => {
              setRows((current) => {
                const index = current.findIndex((row) => row.key === next.key);
                return sortRows(
                  current.map((row, rowIndex) =>
                    row.key === next.key
                      ? next
                      : applyToFollowing && rowIndex > index && !row.deleted
                        ? withAmount(row, next.amount)
                        : row,
                  ),
                );
              });
              setEditing(null);
            }}
            onDelete={() => {
              setRows((current) =>
                editingRow.id === undefined
                  ? current.filter((row) => row.key !== editingRow.key)
                  : current.map((row) => (row.key === editingRow.key ? { ...row, deleted: true } : row)),
              );
              setEditing(null);
            }}
          />
        )}

        {bulk && (
          <BulkSheet
            action={bulk}
            count={selected.size}
            onClose={() => setBulk(null)}
            onApply={(change) => {
              update(selected, change);
              setBulk(null);
              stopSelecting();
            }}
          />
        )}

        <Dialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Odrzucić zmiany?</DialogTitle>
              <DialogDescription>
                {countOf(changes, ["zmiana", "zmiany", "zmian"])} w harmonogramie nie zostanie zapisanych.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" size="touch" onClick={() => setConfirmDiscard(false)}>
                Wróć do edycji
              </Button>
              <Button variant="destructive" size="touch" onClick={onClose}>
                Odrzuć
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </SheetContent>
    </Sheet>
  );
};

const RowEditSheet = ({
  row,
  seq,
  onClose,
  onSave,
  onDelete,
}: {
  row: DraftRow;
  seq: number;
  onClose: () => void;
  onSave: (row: DraftRow, applyToFollowing: boolean) => void;
  onDelete: () => void;
}) => {
  const [draft, setDraft] = useState(row);
  const [applyToFollowing, setApplyToFollowing] = useState(false);
  const formId = `installment-${row.key}`;
  return (
    <ResponsiveSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={seq > 0 ? `Rata ${seq}` : "Rata"}
      description={row.locked ? "Zapłacona: kwoty nie można zmienić ani usunąć raty." : undefined}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button variant="destructive" size="touch-lg" disabled={row.locked} onClick={onDelete}>
            <Trash2Icon aria-hidden />
            Usuń
          </Button>
          <Button type="submit" form={formId} size="touch-lg" disabled={!draft.amount}>
            Gotowe
          </Button>
        </div>
      }
    >
      <form
        id={formId}
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          onSave(draft, applyToFollowing);
        }}
      >
        <DateField
          label="Termin"
          required
          value={draft.dueDate}
          onChange={(dueDate) => setDraft((current) => ({ ...current, dueDate }))}
        />
        <div className="grid grid-cols-2 gap-3">
          {row.locked ? (
            <TextField label="Rata (X)" disabled value={formatMoney(row.amount)} readOnly />
          ) : (
            <MoneyField
              label="Rata (X)"
              required
              value={draft.amount}
              onChange={(amount) => setDraft((current) => ({ ...current, amount: amount ?? 0 }))}
            />
          )}
          <MoneyField
            label="Bufor (Y)"
            value={draft.bufferAmount}
            onChange={(bufferAmount) =>
              setDraft((current) => ({ ...current, bufferAmount: bufferAmount ?? 0 }))
            }
          />
          <MoneyField
            label="Kapitał (opcjonalnie)"
            value={draft.principalAmount}
            onChange={(principalAmount) => setDraft((current) => ({ ...current, principalAmount }))}
          />
          <MoneyField
            label="Odsetki (opcjonalnie)"
            value={draft.interestAmount}
            onChange={(interestAmount) => setDraft((current) => ({ ...current, interestAmount }))}
          />
        </div>
        {!row.locked && (
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input
              type="checkbox"
              className="size-5"
              checked={applyToFollowing}
              onChange={(event) => setApplyToFollowing(event.target.checked)}
            />
            Zastosuj kwotę do kolejnych rat
          </label>
        )}
      </form>
    </ResponsiveSheet>
  );
};

const BulkSheet = ({
  action,
  count,
  onClose,
  onApply,
}: {
  action: BulkAction;
  count: number;
  onClose: () => void;
  onApply: (change: (row: DraftRow) => DraftRow) => void;
}) => {
  const [money, setMoney] = useState<number | null>(null);
  const [dateMode, setDateMode] = useState<"shift" | "day">("shift");
  const [number, setNumber] = useState("");
  const parsed = Number(number);
  const valid =
    action === "dates"
      ? Number.isInteger(parsed) && parsed !== 0 && (dateMode === "shift" || (parsed >= 1 && parsed <= 31))
      : money !== null && (action === "buffer" || money > 0);
  const title = { amount: "Zmień kwotę", buffer: "Zmień bufor", dates: "Zmień daty" }[action];

  return (
    <ResponsiveSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={title}
      description={`Dla ${countOf(count, ["zaznaczonej raty", "zaznaczonych rat", "zaznaczonych rat"])}`}
      footer={
        <Button
          size="touch-lg"
          disabled={!valid}
          onClick={() => {
            if (action === "amount") onApply((row) => withAmount(row, money!));
            else if (action === "buffer") onApply((row) => ({ ...row, bufferAmount: money! }));
            else if (dateMode === "shift") onApply((row) => shiftDates(row, parsed));
            else onApply((row) => setDayOfMonth(row, parsed));
          }}
        >
          Zastosuj
        </Button>
      }
    >
      <div className="grid gap-4">
        {action === "dates" ? (
          <>
            <SegmentedControl
              label="Sposób"
              options={[
                { value: "shift", label: "Przesuń o dni" },
                { value: "day", label: "Dzień miesiąca" },
              ]}
              value={dateMode}
              onChange={setDateMode}
            />
            <TextField
              label={dateMode === "shift" ? "Liczba dni (ujemna: wcześniej)" : "Dzień miesiąca (1–31)"}
              inputMode="numeric"
              value={number}
              onChange={(event) => setNumber(event.target.value)}
            />
          </>
        ) : (
          <MoneyField
            label={action === "amount" ? "Rata (X)" : "Bufor (Y)"}
            value={money}
            onChange={setMoney}
          />
        )}
        {action === "amount" && (
          <p className="text-xs text-muted-foreground">Zapłacone raty zachowają swoją kwotę.</p>
        )}
      </div>
    </ResponsiveSheet>
  );
};
