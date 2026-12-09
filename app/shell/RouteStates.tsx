import { type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { EmptyState } from "@/design/EmptyState.tsx";
import { Button } from "@/design/ui/button.tsx";
import { Skeleton } from "@/design/ui/skeleton.tsx";

export const RoutePending = () => (
  <div role="status" aria-label="Wczytywanie" className="grid gap-3">
    <Skeleton className="h-8 w-48" />
    <Skeleton className="h-40 w-full" />
  </div>
);

export const RouteNotFound = () => (
  <EmptyState title="Nie ma takiej strony" description="Ta strona nie istnieje." />
);

export const RouteError = ({ reset }: ErrorComponentProps) => {
  const router = useRouter();
  return (
    <EmptyState
      title="Coś poszło nie tak"
      description="Nie udało się wczytać danych."
      action={
        <Button
          variant="outline"
          onClick={() => {
            reset();
            void router.invalidate();
          }}
        >
          Spróbuj ponownie
        </Button>
      }
    />
  );
};
