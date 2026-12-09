import type { InferRequestType, InferResponseType } from "hono/client";
import { HttpResponse, http, type RequestHandler } from "msw";
import type { apiClient } from "../api-client.ts";

type Me = InferResponseType<typeof apiClient.api.me.$get, 200>;
type UpdateMeBody = InferRequestType<typeof apiClient.api.me.$patch>["json"];

export const createMe = (overrides: Partial<Me> = {}): Me => ({
  email: "maciek@example.com",
  name: "Maciek",
  defaultName: null,
  sessionExpiresAt: null,
  ...overrides,
});

export const meHandlers = (me: Me): RequestHandler[] => [
  http.get("/api/me", () => HttpResponse.json(me)),
  http.patch("/api/me", async ({ request }) => {
    const { name } = (await request.json()) as UpdateMeBody;
    me.name = name?.trim() || null;
    return HttpResponse.json({ name: me.name });
  }),
  http.post("/api/me/session/renew", () => new HttpResponse(null, { status: 204 })),
];
