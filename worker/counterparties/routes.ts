import { asc, isNull } from "drizzle-orm";
import { Hono } from "hono";
import type { CurrentUserEnv } from "../auth/current-user.ts";
import { createDb } from "../db/client.ts";
import { counterparties } from "../db/schema.ts";

export const counterpartyRoutes = new Hono<CurrentUserEnv>().get("/", async (c) => {
  const rows = await createDb(c.env.DB)
    .select({
      id: counterparties.id,
      kind: counterparties.kind,
      name: counterparties.name,
      taxId: counterparties.taxId,
      email: counterparties.email,
    })
    .from(counterparties)
    .where(isNull(counterparties.deletedAt))
    .orderBy(asc(counterparties.name));
  return c.json(rows);
});
