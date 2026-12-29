import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { type InferRequestType, parseResponse } from "hono/client";
import { apiClient } from "./api-client.ts";
import { counterpartyKeys } from "./counterparties.api.ts";
import { dashboardKeys } from "./dashboard.api.ts";

export type CreateExpenseInput = InferRequestType<typeof apiClient.api.expenses.$post>["json"];

export const expenseKeys = {
  all: ["expenses"] as const,
  month: (month: string | undefined) => [...expenseKeys.all, "month", month ?? "current"] as const,
  detail: (id: number) => [...expenseKeys.all, "detail", id] as const,
  categories: ["expense-categories"] as const,
};

export const expensesQuery = (month?: string) =>
  queryOptions({
    queryKey: expenseKeys.month(month),
    queryFn: () => parseResponse(apiClient.api.expenses.$get({ query: { month } })),
    placeholderData: (previous) => previous,
  });

export const expenseQuery = (id: number) =>
  queryOptions({
    queryKey: expenseKeys.detail(id),
    queryFn: () => parseResponse(apiClient.api.expenses[":id"].$get({ param: { id: String(id) } })),
  });

export const expenseCategoriesQuery = () =>
  queryOptions({
    queryKey: expenseKeys.categories,
    queryFn: () => parseResponse(apiClient.api["expense-categories"].$get()),
    staleTime: 60_000,
  });

export type ExpenseMonth = Awaited<ReturnType<NonNullable<ReturnType<typeof expensesQuery>["queryFn"]>>>;
export type ExpenseRow = ExpenseMonth["items"][number];
export type ExpenseDetail = Awaited<ReturnType<NonNullable<ReturnType<typeof expenseQuery>["queryFn"]>>>;
export type ExpenseCategory = Awaited<
  ReturnType<NonNullable<ReturnType<typeof expenseCategoriesQuery>["queryFn"]>>
>[number];

export const createExpenseMutation = () =>
  mutationOptions({
    mutationFn: (json: CreateExpenseInput) => parseResponse(apiClient.api.expenses.$post({ json })),
    onSuccess: async (_data, input, _result, { client }) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: expenseKeys.all }),
        client.invalidateQueries({ queryKey: dashboardKeys.all }),
        "name" in input.category ? client.invalidateQueries({ queryKey: expenseKeys.categories }) : null,
        input.counterparty && "name" in input.counterparty
          ? client.invalidateQueries({ queryKey: counterpartyKeys.all })
          : null,
      ]);
    },
  });

export const payExpenseMutation = () =>
  mutationOptions({
    mutationFn: ({ id, paidOn }: { id: number; paidOn: string }) =>
      parseResponse(apiClient.api.expenses[":id"].pay.$post({ param: { id: String(id) }, json: { paidOn } })),
    onSuccess: async (_data, _input, _result, { client }) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: expenseKeys.all }),
        client.invalidateQueries({ queryKey: dashboardKeys.all }),
      ]);
    },
  });
