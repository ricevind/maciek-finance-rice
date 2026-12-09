import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { type InferRequestType, parseResponse } from "hono/client";
import { apiClient } from "./api-client.ts";
import { expenseKeys } from "./expenses.api.ts";
import { invoiceKeys } from "./invoices.api.ts";
import { liabilityKeys } from "./liabilities.api.ts";

export type NoteTarget = InferRequestType<typeof apiClient.api.notes.$put>["json"]["target"];

export const noteKeys = {
  all: ["notes"] as const,
  history: (id: number) => [...noteKeys.all, "history", id] as const,
};

export const noteHistoryQuery = (id: number) =>
  queryOptions({
    queryKey: noteKeys.history(id),
    queryFn: () => parseResponse(apiClient.api.notes[":id"].history.$get({ param: { id: String(id) } })),
  });

export type NoteVersion = Awaited<
  ReturnType<NonNullable<ReturnType<typeof noteHistoryQuery>["queryFn"]>>
>[number];

const parentKey = (target: NoteTarget) =>
  "invoiceId" in target
    ? invoiceKeys.detail(target.invoiceId)
    : "liabilityId" in target
      ? liabilityKeys.detail(target.liabilityId)
      : expenseKeys.detail(target.expenseId);

export const saveNoteMutation = () =>
  mutationOptions({
    mutationFn: (json: { target: NoteTarget; body: string }) =>
      parseResponse(apiClient.api.notes.$put({ json })),
    onSuccess: async (_data, { target }, _result, { client }) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: parentKey(target) }),
        client.invalidateQueries({ queryKey: noteKeys.all }),
      ]);
    },
  });
