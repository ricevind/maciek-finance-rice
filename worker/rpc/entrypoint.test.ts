import { exports } from "cloudflare:workers";
import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { auditLog, userIdentities, users } from "../db/schema.ts";
import { monthOf } from "../finance/dates.ts";
import { daysFromToday } from "../test/dates.ts";
import { testDb } from "../test/request.ts";
import { CONTRACT_VERSION, type RpcIdentity } from "./contract.ts";

const rpc = exports.FinanceRpc;
const ada: RpcIdentity = { sub: "rpc-ada", email: "rpc-ada@example.com" };
const grace: RpcIdentity = { sub: "rpc-grace", email: "rpc-grace@example.com" };

const userIdOf = async (identity: RpcIdentity) => {
  const row = await testDb
    .select({ userId: userIdentities.userId })
    .from(userIdentities)
    .where(eq(userIdentities.providerSubject, identity.sub))
    .get();
  return row!.userId;
};

const unwrap = <T>(result: { ok: true; data: T } | { ok: false; status: number; error: string }) => {
  if (!result.ok) throw new Error(`${result.status} ${result.error}`);
  return result.data;
};

describe("FinanceRpc", () => {
  it("reports its contract version", async () => {
    expect(await rpc.contractVersion()).toBe(CONTRACT_VERSION);
  });

  it("refuses a call without a valid identity", async () => {
    expect(await rpc.getMe({ sub: "", email: "nobody" })).toEqual({
      ok: false,
      status: 401,
      error: "Missing or invalid identity",
    });
  });

  it("signs the caller in like the app does", async () => {
    expect(unwrap(await rpc.getMe(ada))).toEqual({ email: ada.email, name: null });
    const user = await testDb.select().from(users).where(eq(users.email, ada.email)).get();
    expect(user).toBeDefined();
  });

  it("records every change with the caller as its author", async () => {
    const { id } = unwrap(
      await rpc.createExpense(grace, {
        category: { name: "Paliwo" },
        counterparty: { name: "Rpc Orlen", kind: "vendor" },
        title: "Tankowanie",
        amount: 321_00,
        periodMonth: monthOf(daysFromToday(0)),
        status: "planned",
      }),
    );
    unwrap(await rpc.markExpensePaid(ada, id, daysFromToday(0)));

    const graceId = await userIdOf(grace);
    const adaId = await userIdOf(ada);
    const changes = await testDb
      .select({ action: auditLog.action, userId: auditLog.userId })
      .from(auditLog)
      .where(and(eq(auditLog.tableName, "expenses"), eq(auditLog.recordId, id)));
    expect(changes).toEqual([
      { action: "insert", userId: graceId },
      { action: "update", userId: adaId },
    ]);

    expect(unwrap(await rpc.getExpense(ada, id))).toMatchObject({
      title: "Tankowanie",
      status: "paid",
      categoryCode: "fuel",
      counterpartyName: "Rpc Orlen",
      amount: 321_00,
    });
  });

  it("passes on the API's refusals with their status and message", async () => {
    expect(await rpc.getInvoice(ada, 999_999)).toEqual({
      ok: false,
      status: 404,
      error: "Invoice not found",
    });
    const invalid = await rpc.createInvoice(ada, {
      counterparty: { name: "Rpc Klient", kind: "client" },
      status: "issued",
      netAmount: 100_00,
    });
    expect(invalid).toMatchObject({ ok: false, status: 400 });
  });

  it("creates a liability, pays and confirms an installment, and keeps a note", async () => {
    const { id } = unwrap(
      await rpc.createLiability(ada, {
        kind: "loan",
        counterparty: { name: "Rpc Bank", kind: "lender" },
        name: "Rpc kredyt",
        amount: 1_000_00,
        installmentCount: 4,
        firstDueDate: daysFromToday(10),
        bufferAmount: 10_00,
      }),
    );
    const liability = unwrap(await rpc.getLiability(ada, id));
    expect(liability.installments.map((installment) => installment.amount)).toEqual([
      250_00, 250_00, 250_00, 250_00,
    ]);

    const payment = unwrap(
      await rpc.addPayment(ada, id, {
        paidOn: daysFromToday(0),
        amount: 250_00,
        status: "planned",
        installmentId: liability.installments[0]!.id,
      }),
    );
    unwrap(await rpc.confirmPayment(grace, id, payment.id, 10_00));
    expect(await rpc.cancelPayment(ada, id, payment.id)).toMatchObject({ ok: false, status: 409 });
    expect(unwrap(await rpc.getLiability(ada, id)).balance).toMatchObject({
      paidAmount: 250_00,
      buffer: 10_00,
    });

    const note = unwrap(await rpc.saveNote(grace, { liabilityId: id }, "Umowa w segregatorze"));
    expect(note).toMatchObject({ body: "Umowa w segregatorze", earlierVersions: 0 });
    const history = unwrap(await rpc.getNoteHistory(ada, note!.id));
    expect(history.map((version) => version.body)).toEqual(["Umowa w segregatorze"]);
  });

  it("reads the dashboard for a month", async () => {
    const month = monthOf(daysFromToday(0));
    expect(unwrap(await rpc.getDashboard(ada, month))).toMatchObject({ month });
    expect(unwrap(await rpc.listInvoices(ada, "overdue"))).toMatchObject({ count: expect.any(Number) });
  });
});
