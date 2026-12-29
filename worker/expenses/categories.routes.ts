import { zValidator } from "@hono/zod-validator";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import type { CurrentUserEnv } from "../auth/current-user.ts";
import { createDb } from "../db/client.ts";
import { expenseCategories } from "../db/schema.ts";
import { asBatch, resolveCategory } from "../finance/refs.ts";
import { name } from "../finance/validation.ts";

export const expenseCategoryRoutes = new Hono<CurrentUserEnv>()
  .get("/", async (c) => {
    const rows = await createDb(c.env.DB)
      .select({ id: expenseCategories.id, code: expenseCategories.code, name: expenseCategories.name })
      .from(expenseCategories)
      .where(and(eq(expenseCategories.active, true), isNull(expenseCategories.deletedAt)))
      .orderBy(asc(expenseCategories.name));
    return c.json(rows);
  })
  /** Finds a category by name (ignoring case) or creates it. */
  .post("/", zValidator("json", z.object({ name })), async (c) => {
    const db = createDb(c.env.DB);
    const input = c.req.valid("json");
    const { statements } = await resolveCategory(db, input, c.get("userId"));
    if (statements.length > 0) await db.batch(asBatch(statements));
    const row = await db
      .select({ id: expenseCategories.id, code: expenseCategories.code, name: expenseCategories.name })
      .from(expenseCategories)
      .where(
        and(
          sql`lower(${expenseCategories.name}) = lower(${input.name})`,
          isNull(expenseCategories.deletedAt),
        ),
      )
      .get();
    if (!row) throw new HTTPException(500, { message: "Category not saved" });
    return c.json(row, 201);
  });
