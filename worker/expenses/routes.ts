import { zValidator } from "@hono/zod-validator";
import { and, asc, desc, eq, isNull, ne } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import type { CurrentUserEnv } from "../auth/current-user.ts";
import { authoredBy } from "../db/audit.ts";
import { createDb } from "../db/client.ts";
import { counterparties, expenseCategories, expenses } from "../db/schema.ts";
import { monthOf, today } from "../finance/dates.ts";
import { asBatch, resolveCategory, resolveCounterparty } from "../finance/refs.ts";
import {
  categoryRef,
  counterpartyRef,
  idParam,
  isoDate,
  isoMonth,
  name,
  optionalText,
  positiveMinorUnits,
} from "../finance/validation.ts";
import { noteFor } from "../notes/note.ts";

type Db = ReturnType<typeof createDb>;

const createExpenseBody = z
  .object({
    category: categoryRef,
    counterparty: counterpartyRef.nullish(),
    title: name,
    amount: positiveMinorUnits,
    periodMonth: isoMonth,
    status: z.enum(["planned", "paid"]),
    dueDate: isoDate.nullish(),
    paidOn: isoDate.nullish(),
    description: optionalText(2000),
  })
  .refine((expense) => expense.status !== "paid" || expense.paidOn, {
    path: ["paidOn"],
    message: "Required",
  });

const expenseColumns = {
  id: expenses.id,
  title: expenses.title,
  status: expenses.status,
  periodMonth: expenses.periodMonth,
  dueDate: expenses.dueDate,
  paidOn: expenses.paidOn,
  currency: expenses.currency,
  amount: expenses.amount,
  categoryId: expenseCategories.id,
  categoryCode: expenseCategories.code,
  categoryName: expenseCategories.name,
  counterpartyId: counterparties.id,
  counterpartyName: counterparties.name,
};

/** Expenses of one settlement month (cancelled ones left out). */
export const monthExpenses = (db: Db, month: string) =>
  db
    .select(expenseColumns)
    .from(expenses)
    .innerJoin(expenseCategories, eq(expenseCategories.id, expenses.categoryId))
    .leftJoin(counterparties, eq(counterparties.id, expenses.counterpartyId))
    .where(and(isNull(expenses.deletedAt), eq(expenses.periodMonth, month), ne(expenses.status, "cancelled")))
    .orderBy(asc(expenses.status), asc(expenses.dueDate), desc(expenses.id));

/** Paid, to pay, and a total per category sorted by amount. */
export const expenseTotals = (rows: Awaited<ReturnType<typeof monthExpenses>>) => {
  const byCategory = new Map<number, { categoryId: number; code: string; name: string; amount: number }>();
  let paid = 0;
  let toPay = 0;
  for (const row of rows) {
    if (row.status === "paid") paid += row.amount;
    else toPay += row.amount;
    const category = byCategory.get(row.categoryId) ?? {
      categoryId: row.categoryId,
      code: row.categoryCode,
      name: row.categoryName,
      amount: 0,
    };
    category.amount += row.amount;
    byCategory.set(row.categoryId, category);
  }
  return {
    total: paid + toPay,
    paid,
    toPay,
    byCategory: [...byCategory.values()].sort((a, b) => b.amount - a.amount),
  };
};

export const expenseRoutes = new Hono<CurrentUserEnv>()
  .get("/", zValidator("query", z.object({ month: isoMonth.optional() })), async (c) => {
    const month = c.req.valid("query").month ?? monthOf(today());
    const items = await monthExpenses(createDb(c.env.DB), month);
    return c.json({ month, items, ...expenseTotals(items) });
  })
  .get("/:id", zValidator("param", idParam), async (c) => {
    const { id } = c.req.valid("param");
    const db = createDb(c.env.DB);
    const expense = await db
      .select({ ...expenseColumns, description: expenses.description })
      .from(expenses)
      .innerJoin(expenseCategories, eq(expenseCategories.id, expenses.categoryId))
      .leftJoin(counterparties, eq(counterparties.id, expenses.counterpartyId))
      .where(and(eq(expenses.id, id), isNull(expenses.deletedAt)))
      .get();
    if (!expense) throw new HTTPException(404, { message: "Expense not found" });
    return c.json({ ...expense, note: await noteFor(db, { expenseId: id }) });
  })
  .post("/", zValidator("json", createExpenseBody), async (c) => {
    const input = c.req.valid("json");
    const userId = c.get("userId");
    const db = createDb(c.env.DB);
    const category = await resolveCategory(db, input.category, userId);
    const counterparty = input.counterparty ? resolveCounterparty(db, input.counterparty, userId) : null;
    const insert = db
      .insert(expenses)
      .values({
        categoryId: category.id,
        counterpartyId: counterparty?.id ?? null,
        title: input.title,
        amount: input.amount,
        periodMonth: input.periodMonth,
        status: input.status,
        dueDate: input.dueDate ?? null,
        paidOn: input.status === "paid" ? (input.paidOn ?? null) : null,
        description: input.description,
        ...authoredBy(userId),
      })
      .returning({ id: expenses.id });
    const results = await db.batch(
      asBatch([...category.statements, ...(counterparty?.statements ?? []), insert]),
    );
    const [created] = results.at(-1) as { id: number }[];
    return c.json({ id: created!.id }, 201);
  })
  .post(
    "/:id/pay",
    zValidator("param", idParam),
    zValidator("json", z.object({ paidOn: isoDate })),
    async (c) => {
      const { id } = c.req.valid("param");
      const updated = await createDb(c.env.DB)
        .update(expenses)
        .set({ status: "paid", paidOn: c.req.valid("json").paidOn, ...authoredBy(c.get("userId")) })
        .where(and(eq(expenses.id, id), eq(expenses.status, "planned"), isNull(expenses.deletedAt)))
        .returning({ id: expenses.id });
      if (updated.length === 0)
        throw new HTTPException(409, { message: "Only a planned expense can be paid" });
      return c.json({ id });
    },
  );
