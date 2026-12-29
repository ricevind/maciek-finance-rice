import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import {
  FileTextIcon,
  LandmarkIcon,
  LayoutDashboardIcon,
  PlusIcon,
  UsersIcon,
  WalletIcon,
} from "lucide-react";
import { useState } from "react";
import { Toaster } from "@/design/ui/sonner.tsx";
import { TooltipProvider } from "@/design/ui/tooltip.tsx";
import { AddSheet } from "../add/AddSheet.tsx";
import { type AddKind, AddSheetContext } from "./addSheet.ts";

const sections = [
  { to: "/", label: "Pulpit", icon: LayoutDashboardIcon, exact: true },
  { to: "/invoices", label: "Faktury", icon: FileTextIcon, exact: false },
  { to: "/liabilities", label: "Zobowiązania", icon: LandmarkIcon, exact: false },
  { to: "/expenses", label: "Wydatki", icon: WalletIcon, exact: false },
] as const;

const kindForPath = (pathname: string): AddKind =>
  pathname.startsWith("/invoices")
    ? "invoice"
    : pathname.startsWith("/liabilities")
      ? "liability"
      : "expense";

export const AppLayout = () => {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [addKind, setAddKind] = useState<AddKind | null>(null);
  const openAdd = (kind?: AddKind) => setAddKind(kind ?? kindForPath(pathname));

  return (
    <TooltipProvider>
      <AddSheetContext value={openAdd}>
        <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
          <aside className="sticky top-0 hidden h-dvh flex-col gap-1 border-r p-4 lg:flex">
            <Link to="/" className="mb-4 px-3 text-lg font-semibold">
              Maciek Finance
            </Link>
            <button
              type="button"
              onClick={() => openAdd()}
              className="mb-4 flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"
            >
              <PlusIcon className="size-4" aria-hidden />
              Dodaj
            </button>
            <nav aria-label="Sekcje" className="grid gap-1">
              {[
                ...sections,
                { to: "/counterparties", label: "Kontrahenci", icon: UsersIcon, exact: false } as const,
              ].map(({ to, label, icon: Icon, exact }) => (
                <Link
                  key={to}
                  to={to}
                  activeOptions={{ exact }}
                  className="flex h-11 items-center gap-3 rounded-lg px-3 text-sm text-muted-foreground data-[status=active]:bg-muted data-[status=active]:font-medium data-[status=active]:text-foreground"
                >
                  <Icon className="size-5" aria-hidden />
                  {label}
                </Link>
              ))}
            </nav>
          </aside>

          <main className="mx-auto w-full max-w-6xl px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:px-8 lg:py-8">
            <Outlet />
          </main>
        </div>

        <nav
          aria-label="Sekcje"
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
        >
          {sections.slice(0, 2).map(({ to, label, icon: Icon, exact }) => (
            <TabLink
              key={to}
              to={to}
              label={label}
              exact={exact}
              icon={<Icon className="size-5" aria-hidden />}
            />
          ))}
          <div className="flex items-center justify-center">
            <button
              type="button"
              aria-label="Dodaj"
              onClick={() => openAdd()}
              className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md"
            >
              <PlusIcon className="size-6" aria-hidden />
            </button>
          </div>
          {sections.slice(2).map(({ to, label, icon: Icon, exact }) => (
            <TabLink
              key={to}
              to={to}
              label={label}
              exact={exact}
              icon={<Icon className="size-5" aria-hidden />}
            />
          ))}
        </nav>

        <AddSheet kind={addKind} onKindChange={setAddKind} onClose={() => setAddKind(null)} />
      </AddSheetContext>
      <Toaster position="top-center" />
    </TooltipProvider>
  );
};

const TabLink = ({
  to,
  label,
  exact,
  icon,
}: {
  to: string;
  label: string;
  exact: boolean;
  icon: React.ReactNode;
}) => (
  <Link
    to={to}
    activeOptions={{ exact }}
    className="flex h-16 flex-col items-center justify-center gap-1 text-[11px] text-muted-foreground data-[status=active]:font-medium data-[status=active]:text-foreground"
  >
    {icon}
    {label}
  </Link>
);
