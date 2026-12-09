import { type InvoiceFilter, invoicesQuery } from "@api/invoices.api.ts";
import { useQuery } from "@tanstack/react-query";
import { getRouteApi, Outlet } from "@tanstack/react-router";
import { SearchIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { ChipGroup } from "@/design/Choice.tsx";
import { EmptyState } from "@/design/EmptyState.tsx";
import { inputClassName } from "@/design/Field.tsx";
import { formatMoney } from "@/design/money.ts";
import { Card } from "@/design/ui/card.tsx";
import { cn } from "@/design/utils.ts";
import { countOf } from "../finance/format.ts";
import { PageHeader } from "../shell/PageHeader.tsx";
import { InvoiceListRow } from "./InvoiceRow.tsx";

const route = getRouteApi("/invoices");

const filters: { value: InvoiceFilter; label: string }[] = [
  { value: "all", label: "Wszystkie" },
  { value: "unpaid", label: "Nieopłacone" },
  { value: "overdue", label: "Przeterminowane" },
  { value: "expected", label: "Oczekiwane" },
  { value: "paid", label: "Zapłacone" },
];

export const InvoicesPage = () => {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const filter = search.filter ?? "all";
  const [text, setText] = useState(search.q ?? "");
  const { data } = useQuery(invoicesQuery(filter, search.q ?? ""));

  useEffect(() => {
    const timer = setTimeout(() => {
      const q = text.trim();
      if (q !== (search.q ?? ""))
        void navigate({ search: (prev) => ({ ...prev, q: q || undefined }), replace: true });
    }, 250);
    return () => clearTimeout(timer);
  }, [text, search.q, navigate]);

  return (
    <>
      <PageHeader title="Faktury" addKind="invoice" />
      <div className="grid gap-3">
        <div className="relative">
          <SearchIcon className="absolute top-3.5 left-3 size-4 text-muted-foreground" aria-hidden />
          <label htmlFor="invoice-search" className="sr-only">
            Szukaj faktur
          </label>
          <input
            id="invoice-search"
            type="search"
            placeholder="Kontrahent lub numer"
            value={text}
            onChange={(event) => setText(event.target.value)}
            className={cn(inputClassName, "pl-9")}
          />
        </div>
        <ChipGroup
          label="Filtr"
          options={filters}
          value={filter}
          onChange={(value) =>
            void navigate({ search: (prev) => ({ ...prev, filter: value === "all" ? undefined : value }) })
          }
        />
        {data && (
          <p className="text-sm text-muted-foreground">
            {countOf(data.count, ["faktura", "faktury", "faktur"])} na kwotę{" "}
            <span className="font-medium text-foreground">{formatMoney(data.totalGross)}</span>
          </p>
        )}
        {data && data.items.length === 0 ? (
          <EmptyState
            title="Brak faktur"
            description={search.q ? "Nic nie pasuje do wyszukiwania." : "Dodaj fakturę przyciskiem +."}
          />
        ) : (
          <Card size="sm" className="py-0">
            <ul className="divide-y">
              {data?.items.map((invoice) => (
                <li key={invoice.id}>
                  <InvoiceListRow invoice={invoice} search={search as Record<string, string>} />
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
      <Outlet />
    </>
  );
};
