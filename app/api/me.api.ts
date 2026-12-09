import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { parseResponse } from "hono/client";
import { reloadThroughAccess } from "./accessSession.ts";
import { apiClient } from "./api-client.ts";

export const meKeys = {
  all: ["me"] as const,
};

export const meQuery = () =>
  queryOptions({
    queryKey: meKeys.all,
    queryFn: () => parseResponse(apiClient.api.me.$get()),
    staleTime: Infinity,
  });

export const updateNameMutation = () =>
  mutationOptions({
    mutationFn: (name: string | null) => parseResponse(apiClient.api.me.$patch({ json: { name } })),
    onSuccess: ({ name }, _vars, _result, { client }) =>
      client.setQueryData(meQuery().queryKey, (old) => (old ? { ...old, name } : old)),
    // A cleared name falls back to the identity provider's, which only the server knows.
    onSettled: (_data, _error, _vars, _result, { client }) =>
      client.invalidateQueries({ queryKey: meKeys.all }),
  });

export const renewSessionMutation = () =>
  mutationOptions({
    mutationFn: () => parseResponse(apiClient.api.me.session.renew.$post()),
    onSuccess: reloadThroughAccess,
  });
