import { type NoteTarget, noteHistoryQuery, saveNoteMutation } from "@api/notes.api.ts";
import { useMutation, useQuery } from "@tanstack/react-query";
import { HistoryIcon, PencilIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/design/ui/button.tsx";
import { Card, CardContent } from "@/design/ui/card.tsx";
import { inputClassName } from "@/design/Field.tsx";
import { cn } from "@/design/utils.ts";
import { countOf } from "../finance/format.ts";
import { ResponsiveSheet } from "../shell/ResponsiveSheet.tsx";

export type Note = {
  id: number;
  body: string;
  updatedAt: string;
  updatedBy: string;
  earlierVersions: number;
};

const formatTimestamp = (value: string | number) =>
  new Intl.DateTimeFormat("pl-PL", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

/** The one note of a record: edit in place, earlier versions from the audit log. */
export const NoteCard = ({ target, note }: { target: NoteTarget; note: Note | null }) => {
  const [editing, setEditing] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const mutation = useMutation(saveNoteMutation());

  const startEditing = () => {
    setDraft(note?.body ?? "");
    setEditing(true);
  };

  return (
    <Card size="sm">
      <CardContent className="grid gap-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-medium">Notatka</h2>
          {!editing && (
            <Button variant="ghost" size="touch" onClick={startEditing}>
              <PencilIcon aria-hidden />
              {note ? "Edytuj" : "Dodaj"}
            </Button>
          )}
        </div>
        {editing ? (
          <form
            className="grid gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              mutation.mutate(
                { target, body: draft },
                {
                  onSuccess: () => {
                    setEditing(false);
                    toast.success("Notatka zapisana");
                  },
                  onError: () => toast.error("Nie udało się zapisać notatki"),
                },
              );
            }}
          >
            <label className="sr-only" htmlFor="note-body">
              Treść notatki
            </label>
            <textarea
              id="note-body"
              autoFocus
              rows={5}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              className={cn(inputClassName, "h-auto min-h-28 py-2")}
              placeholder="Ustalenia, kontakt, szczegóły"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="touch" onClick={() => setEditing(false)}>
                Anuluj
              </Button>
              <Button type="submit" size="touch" disabled={mutation.isPending}>
                Zapisz
              </Button>
            </div>
          </form>
        ) : note ? (
          <>
            <p className="text-sm whitespace-pre-wrap">{note.body}</p>
            <p className="text-xs text-muted-foreground">
              Zmieniona {formatTimestamp(note.updatedAt)} przez {note.updatedBy}
            </p>
            {note.earlierVersions > 0 && (
              <Button variant="link" className="h-11 w-fit px-0" onClick={() => setHistoryOpen(true)}>
                <HistoryIcon aria-hidden />
                Historia zmian ({note.earlierVersions})
              </Button>
            )}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Brak notatki.</p>
        )}
      </CardContent>
      {note && <NoteHistorySheet noteId={note.id} open={historyOpen} onOpenChange={setHistoryOpen} />}
    </Card>
  );
};

const NoteHistorySheet = ({
  noteId,
  open,
  onOpenChange,
}: {
  noteId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { data, isPending } = useQuery({ ...noteHistoryQuery(noteId), enabled: open });
  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Historia zmian"
      description={data ? countOf(data.length, ["wersja", "wersje", "wersji"]) : undefined}
    >
      {isPending ? (
        <p className="text-sm text-muted-foreground">Wczytywanie…</p>
      ) : (
        <ol className="grid gap-4">
          {data?.map((version, index) => (
            <li key={version.id} className="grid gap-1 border-b pb-4 last:border-b-0">
              <p className="text-xs text-muted-foreground">
                {index === 0 ? "Aktualna, " : ""}
                {formatTimestamp(version.occurredAt)}, {version.author ?? "nieznany autor"}
              </p>
              <p className="text-sm whitespace-pre-wrap">{version.body || "(usunięta)"}</p>
            </li>
          ))}
        </ol>
      )}
    </ResponsiveSheet>
  );
};
