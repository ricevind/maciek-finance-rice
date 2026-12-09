import { Hono } from "hono";
import { csrf } from "hono/csrf";
import { accessAuth } from "./auth/access.ts";
import { currentUser } from "./auth/current-user.ts";
import { healthRoutes } from "./health/routes.ts";
import { meRoutes } from "./me/routes.ts";

const api = new Hono<{ Bindings: Env }>()
  .basePath("/api")
  .use(csrf())
  .route("/health", healthRoutes)
  .use(accessAuth)
  .use(currentUser)
  .route("/me", meRoutes);

export type AppType = typeof api;

export default api;
