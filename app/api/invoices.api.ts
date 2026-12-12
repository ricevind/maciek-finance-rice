import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { type InferRequestType, parseResponse } from "hono/client";
import { apiClient } from "./api-client.ts";
import { counterpartyKeys } from "./counterparties.api.ts";
import { dashboardKeys } from "./dashboard.api.ts";

export type InvoiceFilter = "all" | "unpaid" | "overdue" | "expected" | "paid";
export type CreateInvoiceInput = InferRequestType<typeof apiClient.api.invoices.$post>["json"];

export const invoiceKeys = {
  all: ["invoices"] as const,
  lists: () => [...invoiceKeys.all, "list"] as const,
  list: (filter: InvoiceFilter, q: string) => [...invoiceKeys.lists(), filter, q] as const,
  detail: (id: number) => [...invoiceKeys.all, "detail", id] as const,
};

export const invoicesQuery = (filter: InvoiceFilter, q = "") =>
  queryOptions({
    queryKey: invoiceKeys.list(filter, q),
    queryFn: () => parseResponse(apiClient.api.invoices.$get({ query: { filter, ...(q ? { q } : {}) } })),
    placeholderData: (previous) => previous,
  });

export const invoiceQuery = (id: number) =>
  queryOptions({
    queryKey: invoiceKeys.detail(id),
    queryFn: () => parseResponse(apiClient.api.invoices[":id"].$get({ param: { id: String(id) } })),
  });

export type InvoiceList = Awaited<ReturnType<NonNullable<ReturnType<typeof invoicesQuery>["queryFn"]>>>;
export type InvoiceRow = InvoiceList["items"][number];
export type InvoiceDetail = Awaited<ReturnType<NonNullable<ReturnType<typeof invoiceQuery>["queryFn"]>>>;

export const createInvoiceMutation = () =>
  mutationOptions({
    mutationFn: (json: CreateInvoiceInput) => parseResponse(apiClient.api.invoices.$post({ json })),
    onSuccess: async (_data, input, _result, { client }) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: invoiceKeys.all }),
        client.invalidateQueries({ queryKey: dashboardKeys.all }),
        "name" in input.counterparty ? client.invalidateQueries({ queryKey: counterpartyKeys.all }) : null,
      ]);
    },
  });

export const payInvoiceMutation = () =>
  mutationOptions({
    mutationFn: ({ id, paidOn }: { id: number; paidOn: string }) =>
      parseResponse(apiClient.api.invoices[":id"].pay.$post({ param: { id: String(id) }, json: { paidOn } })),
    onSuccess: async (_data, _input, _result, { client }) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: invoiceKeys.all }),
        client.invalidateQueries({ queryKey: dashboardKeys.all }),
      ]);
    },
  });
