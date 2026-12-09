import { Hono } from "hono";

export const healthRoutes = new Hono<{ Bindings: Env }>().get("/", (c) => c.json({ status: "ok" as const }));
