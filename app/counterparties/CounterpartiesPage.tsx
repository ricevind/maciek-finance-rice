import { counterpartiesQuery } from "@api/counterparties.api.ts";
import { useSuspenseQuery } from "@tanstack/react-query";
import { EmptyState } from "@/design/EmptyState.tsx";
import { StatusBadge } from "@/design/StatusBadge.tsx";
import { Card } from "@/design/ui/card.tsx";
import { counterpartyKindLabel } from "../finance/format.ts";
import { PageHeader } from "../shell/PageHeader.tsx";

export const CounterpartiesPage = () => {
  const { data } = useSuspenseQuery(counterpartiesQuery());
  return (
    <>
      <PageHeader title="Kontrahenci" />
      {data.length === 0 ? (
        <EmptyState
          title="Brak kontrahentów"
          description="Kontrahenci powstają przy dodawaniu faktury, wydatku lub zobowiązania."
        />
      ) : (
        <Card size="sm" className="py-0">
          <ul className="divide-y">
            {data.map((counterparty) => (
              <li
                key={counterparty.id}
                className="flex min-h-14 items-center justify-between gap-3 px-3 py-2"
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{counterparty.name}</span>
                  {counterparty.taxId && (
                    <span className="block text-xs text-muted-foreground">NIP {counterparty.taxId}</span>
                  )}
                </span>
                <StatusBadge tone="outline">{counterpartyKindLabel[counterparty.kind]}</StatusBadge>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
};
