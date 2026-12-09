import { env } from "cloudflare:workers";
import { and, desc, eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { testDb as db } from "../test/request.ts";
import { authoredBy, deletedBy } from "./audit.ts";
import { auditTriggers } from "./audit-triggers.ts";
import { auditLog, counterparties, expenseCategories, invoices, notes, users } from "./schema.ts";

let userId: number;
let otherUserId: number;

const createUser = async (email: string) => {
  const [row] = await db.insert(users).values({ email }).returning({ id: users.id });
  return row.id;
};

const latestAudit = (tableName: string, recordId: number) =>
  db
    .select()
    .from(auditLog)
    .where(and(eq(auditLog.tableName, tableName), eq(auditLog.recordId, recordId)))
    .orderBy(desc(auditLog.id))
    .get();

const createCounterparty = async () => {
  const [row] = await db
    .insert(counterparties)
    .values({ kind: "lender", name: "Bank", ...authoredBy(userId) })
    .returning({ id: counterparties.id });
  return row.id;
};

beforeEach(async () => {
  userId = await createUser(`a-${crypto.randomUUID()}@test`);
  otherUserId = await createUser(`b-${crypto.randomUUID()}@test`);
});

describe("audit triggers", () => {
  it("are installed exactly as the schema generates them", async () => {
    const { results } = await env.DB.prepare(
      "SELECT sql FROM sqlite_master WHERE type = 'trigger' ORDER BY name",
    ).all<{ sql: string }>();

    expect(results.map((row) => row.sql).sort()).toEqual(auditTriggers().sort());
  });

  it("logs an insert with the whole row and its author", async () => {
    const id = await createCounterparty();

    const entry = await latestAudit("counterparties", id);
    expect(entry).toMatchObject({ action: "insert", userId, oldData: null });
    expect(entry?.newData).toMatchObject({ id, kind: "lender", name: "Bank", updated_by: userId });
  });

  it("logs an update with the old and new row and the editing user", async () => {
    const id = await createCounterparty();

    await db
      .update(counterparties)
      .set({ name: "mBank", ...authoredBy(otherUserId) })
      .where(eq(counterparties.id, id));

    const entry = await latestAudit("counterparties", id);
    expect(entry).toMatchObject({ action: "update", userId: otherUserId });
    expect(entry?.oldData).toMatchObject({ name: "Bank" });
    expect(entry?.newData).toMatchObject({ name: "mBank" });
  });

  it("rejects an update that does not name its author", async () => {
    const id = await createCounterparty();

    await expect(
      db.update(counterparties).set({ name: "mBank" }).where(eq(counterparties.id, id)),
    ).rejects.toThrow();
  });

  it("logs a soft delete as delete", async () => {
    const id = await createCounterparty();

    await db.update(counterparties).set(deletedBy(otherUserId)).where(eq(counterparties.id, id));

    expect(await latestAudit("counterparties", id)).toMatchObject({
      action: "delete",
      userId: otherUserId,
    });
  });

  it("rejects a hard delete", async () => {
    const id = await createCounterparty();

    await expect(db.delete(counterparties).where(eq(counterparties.id, id))).rejects.toThrow();
  });

  it("keeps the audit log append-only", async () => {
    await createCounterparty();

    await expect(db.update(auditLog).set({ userId: null })).rejects.toThrow();
    await expect(db.delete(auditLog)).rejects.toThrow();
  });
});

describe("finance constraints", () => {
  it("seeds the expense categories", async () => {
    const rows = await db.select({ code: expenseCategories.code }).from(expenseCategories);

    expect(rows.map((row) => row.code).sort()).toEqual(
      ["company", "owner_draw", "salary", "tax_office", "zus"].sort(),
    );
  });

  it("requires paid_on exactly when an invoice is paid", async () => {
    const counterpartyId = await createCounterparty();
    const invoice = {
      counterpartyId,
      number: "FV/1/2026",
      title: "Praca",
      issueDate: "2026-11-01",
      dueDate: "2026-11-15",
      netAmount: 100_000,
      vatAmount: 23_000,
      grossAmount: 123_000,
      ...authoredBy(userId),
    };

    await expect(db.insert(invoices).values({ ...invoice, status: "paid" })).rejects.toThrow();
    await expect(
      db.insert(invoices).values({ ...invoice, status: "paid", paidOn: "2026-11-20" }),
    ).resolves.toBeDefined();
  });

  it("lets an expected invoice go without number and dates", async () => {
    const counterpartyId = await createCounterparty();

    await expect(
      db.insert(invoices).values({
        counterpartyId,
        title: "Wdrożenie, styczeń",
        status: "expected",
        netAmount: 500_000,
        grossAmount: 500_000,
        ...authoredBy(userId),
      }),
    ).resolves.toBeDefined();
  });

  it("attaches a note to exactly one record", async () => {
    const counterpartyId = await createCounterparty();
    const [invoice] = await db
      .insert(invoices)
      .values({
        counterpartyId,
        title: "Oczekiwana",
        status: "expected",
        netAmount: 1,
        grossAmount: 1,
        ...authoredBy(userId),
      })
      .returning({ id: invoices.id });
    const note = { kind: "agreement" as const, body: "Przesunięcie terminu", occurredOn: "2026-12-01" };

    await expect(db.insert(notes).values({ ...note, ...authoredBy(userId) })).rejects.toThrow();
    await expect(
      db.insert(notes).values({ ...note, invoiceId: invoice.id, ...authoredBy(userId) }),
    ).resolves.toBeDefined();
  });

  it("counts audit rows only through triggers", async () => {
    const before = await db
      .select({ count: sql<number>`count(*)` })
      .from(auditLog)
      .get();
    await createCounterparty();
    const after = await db
      .select({ count: sql<number>`count(*)` })
      .from(auditLog)
      .get();

    expect((after?.count ?? 0) - (before?.count ?? 0)).toBe(1);
  });
});
