import { Link } from "@tanstack/react-router";
import { ChevronLeftIcon, PlusIcon } from "lucide-react";
import type { ReactNode } from "react";
import { type AddKind, useOpenAddSheet } from "./addSheet.ts";

/** Page title with an optional back link (detail screens) and, on desktop, the add button. */
export const PageHeader = ({
  title,
  back,
  addKind,
  children,
}: {
  title: string;
  back?: { to: string; label: string };
  addKind?: AddKind;
  children?: ReactNode;
}) => {
  const openAdd = useOpenAddSheet();
  return (
    <header className="mb-4 grid gap-2 lg:mb-6">
      {back && (
        <Link
          to={back.to}
          className="-ml-2 flex h-11 w-fit items-center gap-1 rounded-lg px-2 text-sm text-muted-foreground"
        >
          <ChevronLeftIcon className="size-5" aria-hidden />
          {back.label}
        </Link>
      )}
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {addKind && (
          <button
            type="button"
            onClick={() => openAdd(addKind)}
            className="hidden h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground lg:flex"
          >
            <PlusIcon className="size-4" aria-hidden />
            Dodaj
          </button>
        )}
      </div>
      {children}
    </header>
  );
};
