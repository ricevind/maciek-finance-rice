import { queryOptions } from "@tanstack/react-query";
import { parseResponse } from "hono/client";
import { apiClient } from "./api-client.ts";

export const counterpartyKeys = {
  all: ["counterparties"] as const,
};

export const counterpartiesQuery = () =>
  queryOptions({
    queryKey: counterpartyKeys.all,
    queryFn: () => parseResponse(apiClient.api.counterparties.$get()),
    staleTime: 60_000,
  });

export type Counterparty = Awaited<
  ReturnType<NonNullable<ReturnType<typeof counterpartiesQuery>["queryFn"]>>
>[number];
export type CounterpartyKind = Counterparty["kind"];
