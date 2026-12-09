import { type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { EmptyState } from "@/design/EmptyState.tsx";
import { Button } from "@/design/ui/button.tsx";
import { Skeleton } from "@/design/ui/skeleton.tsx";

export const RoutePending = () => (
  <div role="status" aria-label="Loading" className="grid gap-3">
    <Skeleton className="h-8 w-48" />
    <Skeleton className="h-40 w-full" />
  </div>
);

export const RouteNotFound = () => (
  <EmptyState title="Page not found" description="This page does not exist." />
);

export const RouteError = ({ reset }: ErrorComponentProps) => {
  const router = useRouter();
  return (
    <EmptyState
      title="Something went wrong"
      description="The data could not be loaded."
      action={
        <Button
          variant="outline"
          onClick={() => {
            reset();
            void router.invalidate();
          }}
        >
          Try again
        </Button>
      }
    />
  );
};
