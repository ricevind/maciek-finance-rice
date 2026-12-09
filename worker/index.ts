import { Hono } from "hono";
import { csrf } from "hono/csrf";
import { accessAuth } from "./auth/access.ts";
import { currentUser } from "./auth/current-user.ts";
import { counterpartyRoutes } from "./counterparties/routes.ts";
import { dashboardRoutes } from "./dashboard/routes.ts";
import { expenseCategoryRoutes } from "./expenses/categories.routes.ts";
import { expenseRoutes } from "./expenses/routes.ts";
import { healthRoutes } from "./health/routes.ts";
import { invoiceRoutes } from "./invoices/routes.ts";
import { liabilityRoutes } from "./liabilities/routes.ts";
import { meRoutes } from "./me/routes.ts";
import { noteRoutes } from "./notes/routes.ts";

const api = new Hono<{ Bindings: Env }>()
  .basePath("/api")
  .use(csrf())
  .route("/health", healthRoutes)
  .use(accessAuth)
  .use(currentUser)
  .route("/me", meRoutes)
  .route("/dashboard", dashboardRoutes)
  .route("/counterparties", counterpartyRoutes)
  .route("/invoices", invoiceRoutes)
  .route("/liabilities", liabilityRoutes)
  .route("/expenses", expenseRoutes)
  .route("/expense-categories", expenseCategoryRoutes)
  .route("/notes", noteRoutes);

export type AppType = typeof api;

export default api;
