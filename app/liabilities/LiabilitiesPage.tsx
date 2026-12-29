import { liabilitiesQuery } from "@api/liabilities.api.ts";
import { useSuspenseQuery } from "@tanstack/react-query";
import { EmptyState } from "@/design/EmptyState.tsx";
import { PageHeader } from "../shell/PageHeader.tsx";
import { LiabilityCard } from "./LiabilityCard.tsx";

export const LiabilitiesPage = () => {
  const { data } = useSuspenseQuery(liabilitiesQuery());
  return (
    <>
      <PageHeader title="Zobowiązania" addKind="liability" />
      {data.length === 0 ? (
        <EmptyState
          title="Brak zobowiązań"
          description="Dodaj kredyt, zakup na raty lub leasing przyciskiem +."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.map((liability) => (
            <LiabilityCard key={liability.id} liability={liability} />
          ))}
        </div>
      )}
    </>
  );
};
