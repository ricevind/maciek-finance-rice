import type { QueryClient } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  type RouterHistory,
} from "@tanstack/react-router";
import { counterpartiesQuery } from "@api/counterparties.api.ts";
import { dashboardQuery } from "@api/dashboard.api.ts";
import { expenseQuery, expensesQuery } from "@api/expenses.api.ts";
import { type InvoiceFilter, invoiceQuery, invoicesQuery } from "@api/invoices.api.ts";
import { liabilitiesQuery, liabilityQuery } from "@api/liabilities.api.ts";
import { CounterpartiesPage } from "./counterparties/CounterpartiesPage.tsx";
import { DashboardPage } from "./dashboard/DashboardPage.tsx";
import { ExpenseDetailSheet } from "./expenses/ExpenseDetailSheet.tsx";
import { ExpensesPage } from "./expenses/ExpensesPage.tsx";
import { InvoiceDetailSheet } from "./invoices/InvoiceDetailSheet.tsx";
import { InvoicesPage } from "./invoices/InvoicesPage.tsx";
import { LiabilitiesPage } from "./liabilities/LiabilitiesPage.tsx";
import { LiabilityPage } from "./liabilities/LiabilityPage.tsx";
import { AppLayout } from "./shell/AppLayout.tsx";
import { RouteError, RouteNotFound, RoutePending } from "./shell/RouteStates.tsx";

const rootRoute = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: AppLayout,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(dashboardQuery()),
  component: DashboardPage,
});

const invoiceFilters: InvoiceFilter[] = ["all", "unpaid", "overdue", "expected", "paid"];

export type InvoiceSearch = { filter?: InvoiceFilter; q?: string };

const invoicesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/invoices",
  validateSearch: (search: Record<string, unknown>): InvoiceSearch => ({
    ...(invoiceFilters.includes(search.filter as InvoiceFilter) && search.filter !== "all"
      ? { filter: search.filter as InvoiceFilter }
      : {}),
    ...(typeof search.q === "string" && search.q ? { q: search.q } : {}),
  }),
  loaderDeps: ({ search }) => search,
  loader: ({ context: { queryClient }, deps }) =>
    queryClient.ensureQueryData(invoicesQuery(deps.filter ?? "all", deps.q ?? "")),
  component: InvoicesPage,
});

const invoiceRoute = createRoute({
  getParentRoute: () => invoicesRoute,
  path: "$id",
  params: { parse: ({ id }) => ({ id: Number(id) }), stringify: ({ id }) => ({ id: String(id) }) },
  loader: ({ context: { queryClient }, params }) => queryClient.ensureQueryData(invoiceQuery(params.id)),
  pendingComponent: () => null,
  component: InvoiceDetailSheet,
});

const liabilitiesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/liabilities",
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(liabilitiesQuery()),
  component: LiabilitiesPage,
});

const liabilityRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/liabilities/$id",
  params: { parse: ({ id }) => ({ id: Number(id) }), stringify: ({ id }) => ({ id: String(id) }) },
  loader: ({ context: { queryClient }, params }) => queryClient.ensureQueryData(liabilityQuery(params.id)),
  component: LiabilityPage,
});

export type ExpenseSearch = { month?: string };

const expensesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/expenses",
  validateSearch: (search: Record<string, unknown>): ExpenseSearch =>
    typeof search.month === "string" && /^\d{4}-\d{2}$/.test(search.month) ? { month: search.month } : {},
  loaderDeps: ({ search }) => search,
  loader: ({ context: { queryClient }, deps }) => queryClient.ensureQueryData(expensesQuery(deps.month)),
  component: ExpensesPage,
});

const expenseRoute = createRoute({
  getParentRoute: () => expensesRoute,
  path: "$id",
  params: { parse: ({ id }) => ({ id: Number(id) }), stringify: ({ id }) => ({ id: String(id) }) },
  loader: ({ context: { queryClient }, params }) => queryClient.ensureQueryData(expenseQuery(params.id)),
  pendingComponent: () => null,
  component: ExpenseDetailSheet,
});

const counterpartiesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/counterparties",
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(counterpartiesQuery()),
  component: CounterpartiesPage,
});

const routeTree = rootRoute.addChildren([
  dashboardRoute,
  invoicesRoute.addChildren([invoiceRoute]),
  liabilitiesRoute,
  liabilityRoute,
  expensesRoute.addChildren([expenseRoute]),
  counterpartiesRoute,
]);

export const createAppRouter = (queryClient: QueryClient, history?: RouterHistory) =>
  createRouter({
    routeTree,
    history,
    context: { queryClient },
    defaultPendingComponent: RoutePending,
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
  });

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
