import { Hono, type MiddlewareHandler } from "hono";
import { csrf } from "hono/csrf";
import { accessAuth, type AccessAuthEnv } from "./auth/access.ts";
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

// One chain for both doors: the public one checks the Access JWT, the RPC entrypoint passes a caller's identity.
export const createApi = (auth: MiddlewareHandler<AccessAuthEnv>) =>
  new Hono<{ Bindings: Env }>()
    .basePath("/api")
    .use(csrf())
    .route("/health", healthRoutes)
    .use(auth)
    .use(currentUser)
    .route("/me", meRoutes)
    .route("/dashboard", dashboardRoutes)
    .route("/counterparties", counterpartyRoutes)
    .route("/invoices", invoiceRoutes)
    .route("/liabilities", liabilityRoutes)
    .route("/expenses", expenseRoutes)
    .route("/expense-categories", expenseCategoryRoutes)
    .route("/notes", noteRoutes);

const api = createApi(accessAuth);

export type AppType = typeof api;

export { FinanceRpc } from "./rpc/entrypoint.ts";

export default api;
