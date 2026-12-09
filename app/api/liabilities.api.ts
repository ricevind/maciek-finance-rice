import { mutationOptions, queryOptions, type QueryClient } from "@tanstack/react-query";
import { type InferRequestType, parseResponse } from "hono/client";
import { apiClient } from "./api-client.ts";
import { counterpartyKeys } from "./counterparties.api.ts";
import { dashboardKeys } from "./dashboard.api.ts";

const liability = apiClient.api.liabilities[":id"];

export type CreateLiabilityInput = InferRequestType<typeof apiClient.api.liabilities.$post>["json"];
export type ScheduleInput = InferRequestType<(typeof liability)["schedule"]["$put"]>["json"]["installments"];
export type CreatePaymentInput = InferRequestType<(typeof liability)["payments"]["$post"]>["json"];
export type CreateWithdrawalInput = InferRequestType<
  (typeof liability)["buffer-withdrawals"]["$post"]
>["json"];

export const liabilityKeys = {
  all: ["liabilities"] as const,
  list: () => [...liabilityKeys.all, "list"] as const,
  detail: (id: number) => [...liabilityKeys.all, "detail", id] as const,
};

export const liabilitiesQuery = () =>
  queryOptions({
    queryKey: liabilityKeys.list(),
    queryFn: () => parseResponse(apiClient.api.liabilities.$get()),
  });

export const liabilityQuery = (id: number) =>
  queryOptions({
    queryKey: liabilityKeys.detail(id),
    queryFn: () => parseResponse(liability.$get({ param: { id: String(id) } })),
  });

export type LiabilitySummary = Awaited<
  ReturnType<NonNullable<ReturnType<typeof liabilitiesQuery>["queryFn"]>>
>[number];
export type LiabilityDetail = Awaited<ReturnType<NonNullable<ReturnType<typeof liabilityQuery>["queryFn"]>>>;
export type Installment = LiabilityDetail["installments"][number];
export type Payment = LiabilityDetail["payments"][number];
export type Withdrawal = LiabilityDetail["withdrawals"][number];

const refresh = (client: QueryClient) =>
  Promise.all([
    client.invalidateQueries({ queryKey: liabilityKeys.all }),
    client.invalidateQueries({ queryKey: dashboardKeys.all }),
  ]);

export const createLiabilityMutation = () =>
  mutationOptions({
    mutationFn: (json: CreateLiabilityInput) => parseResponse(apiClient.api.liabilities.$post({ json })),
    onSuccess: async (_data, input, _result, { client }) => {
      await Promise.all([
        refresh(client),
        "name" in input.counterparty ? client.invalidateQueries({ queryKey: counterpartyKeys.all }) : null,
      ]);
    },
  });

export const saveScheduleMutation = () =>
  mutationOptions({
    mutationFn: ({ id, installments }: { id: number; installments: ScheduleInput }) =>
      parseResponse(liability.schedule.$put({ param: { id: String(id) }, json: { installments } })),
    onSuccess: (_data, _input, _result, { client }) => refresh(client),
  });

export const addPaymentMutation = () =>
  mutationOptions({
    mutationFn: ({ id, payment }: { id: number; payment: CreatePaymentInput }) =>
      parseResponse(liability.payments.$post({ param: { id: String(id) }, json: payment })),
    onSuccess: (_data, _input, _result, { client }) => refresh(client),
  });

export const confirmPaymentMutation = () =>
  mutationOptions({
    mutationFn: ({ id, paymentId, bufferAmount }: { id: number; paymentId: number; bufferAmount: number }) =>
      parseResponse(
        liability.payments[":paymentId"].confirm.$post({
          param: { id: String(id), paymentId: String(paymentId) },
          json: { bufferAmount },
        }),
      ),
    onSuccess: (_data, _input, _result, { client }) => refresh(client),
  });

export const cancelPaymentMutation = () =>
  mutationOptions({
    mutationFn: ({ id, paymentId }: { id: number; paymentId: number }) =>
      parseResponse(
        liability.payments[":paymentId"].cancel.$post({
          param: { id: String(id), paymentId: String(paymentId) },
        }),
      ),
    onSuccess: (_data, _input, _result, { client }) => refresh(client),
  });

export const addWithdrawalMutation = () =>
  mutationOptions({
    mutationFn: ({ id, withdrawal }: { id: number; withdrawal: CreateWithdrawalInput }) =>
      parseResponse(liability["buffer-withdrawals"].$post({ param: { id: String(id) }, json: withdrawal })),
    onSuccess: (_data, _input, _result, { client }) => refresh(client),
  });

export const cancelWithdrawalMutation = () =>
  mutationOptions({
    mutationFn: ({ id, withdrawalId }: { id: number; withdrawalId: number }) =>
      parseResponse(
        liability["buffer-withdrawals"][":withdrawalId"].cancel.$post({
          param: { id: String(id), withdrawalId: String(withdrawalId) },
        }),
      ),
    onSuccess: (_data, _input, _result, { client }) => refresh(client),
  });
