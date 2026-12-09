import type { QueryClient } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  type RouterHistory,
} from "@tanstack/react-router";
import { meQuery } from "@api/me.api.ts";
import { DashboardPage } from "./dashboard/DashboardPage.tsx";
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
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(meQuery()),
  component: DashboardPage,
});

const routeTree = rootRoute.addChildren([dashboardRoute]);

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
