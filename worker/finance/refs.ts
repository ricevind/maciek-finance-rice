import { and, eq, isNull, sql, type SQL } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { authoredBy } from "../db/audit.ts";
import type { createDb } from "../db/client.ts";
import { counterparties, expenseCategories } from "../db/schema.ts";
import type { CategoryRef, CounterpartyRef } from "./validation.ts";

type Db = ReturnType<typeof createDb>;
export type Statement = BatchItem<"sqlite">;

/** Statements to run first, then the id (a value, or a subquery over the row they insert). */
type Resolved = { statements: Statement[]; id: number | SQL };

/**
 * A counterparty for a new record. A new one is inserted in the same batch; the
 * record then reads its id back by name (the newest row with that name).
 */
export const resolveCounterparty = (db: Db, ref: CounterpartyRef, userId: number): Resolved => {
  if ("id" in ref) return { statements: [], id: ref.id };
  return {
    statements: [db.insert(counterparties).values({ kind: ref.kind, name: ref.name, ...authoredBy(userId) })],
    id: sql`(select max(${counterparties.id}) from ${counterparties} where ${counterparties.name} = ${ref.name})`,
  };
};

/** `Części zamienne` → `czesci_zamienne`. */
export const categoryCode = (name: string) =>
  name
    .toLowerCase()
    .replaceAll("ł", "l")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "category";

/** An expense category by id, by name (case-insensitive), or created from the name. */
export const resolveCategory = async (db: Db, ref: CategoryRef, userId: number): Promise<Resolved> => {
  if ("id" in ref) return { statements: [], id: ref.id };
  const existing = await db
    .select({ id: expenseCategories.id, active: expenseCategories.active })
    .from(expenseCategories)
    .where(
      and(sql`lower(${expenseCategories.name}) = lower(${ref.name})`, isNull(expenseCategories.deletedAt)),
    )
    .get();
  if (existing) {
    return {
      statements: existing.active
        ? []
        : [
            db
              .update(expenseCategories)
              .set({ active: true, ...authoredBy(userId) })
              .where(eq(expenseCategories.id, existing.id)),
          ],
      id: existing.id,
    };
  }
  const base = categoryCode(ref.name);
  const taken = new Set(
    (
      await db
        .select({ code: expenseCategories.code })
        .from(expenseCategories)
        .where(sql`${expenseCategories.code} = ${base} or ${expenseCategories.code} like ${`${base}_%`}`)
    ).map((row) => row.code),
  );
  let code = base;
  for (let suffix = 2; taken.has(code); suffix++) code = `${base}_${suffix}`;
  return {
    statements: [db.insert(expenseCategories).values({ code, name: ref.name, ...authoredBy(userId) })],
    id: sql`(select ${expenseCategories.id} from ${expenseCategories} where ${expenseCategories.code} = ${code})`,
  };
};

/** `db.batch` wants a non-empty tuple. */
export const asBatch = (statements: Statement[]) => statements as [Statement, ...Statement[]];
