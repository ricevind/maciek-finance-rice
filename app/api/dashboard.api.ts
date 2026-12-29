import { queryOptions } from "@tanstack/react-query";
import { parseResponse } from "hono/client";
import { apiClient } from "./api-client.ts";

export const dashboardKeys = {
  all: ["dashboard"] as const,
  month: (month: string | undefined) => [...dashboardKeys.all, month ?? "current"] as const,
};

export const dashboardQuery = (month?: string) =>
  queryOptions({
    queryKey: dashboardKeys.month(month),
    queryFn: () => parseResponse(apiClient.api.dashboard.$get({ query: { month } })),
  });

export type Dashboard = Awaited<ReturnType<NonNullable<ReturnType<typeof dashboardQuery>["queryFn"]>>>;
