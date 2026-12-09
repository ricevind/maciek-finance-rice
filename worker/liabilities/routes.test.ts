import { describe, expect, it } from "vitest";
import { daysFromToday } from "../test/dates.ts";
import { request } from "../test/request.ts";

import { and, eq } from "drizzle-orm";
import { auditLog } from "../db/schema.ts";
import { testDb } from "../test/request.ts";

type Detail = {
  amount: number;
  totalToRepay: number;
  lastDueDate: string | null;
  balance: {
    paidAmount: number;
    remainingAmount: number;
    buffer: number;
    plannedBuffer: number | null;
    arrears: number | null;
    unconfirmedCount: number;
    nextInstallment: unknown;
  };
  installments: {
    id: number;
    seqNo: number;
    dueDate: string;
    amount: number;
    bufferAmount: number;
    locked: boolean;
    leftToPay: number;
  }[];
  payments: { id: number; status: string; amount: number; bufferAmount: number }[];
  withdrawals: { id: number; status: string; amount: number }[];
  note: unknown;
};

const createLoan = async (overrides: Record<string, unknown> = {}) => {
  const response = await request("POST", "/liabilities", {
    kind: "loan",
    counterparty: { name: "mBank", kind: "lender" },
    name: "Kredyt na koparkę",
    amount: 3_000_00,
    installmentCount: 3,
    firstDueDate: daysFromToday(-10),
    bufferAmount: 200_00,
    ...overrides,
  });
  expect(response.status).toBe(201);
  return ((await response.json()) as { id: number }).id;
};

const detail = async (id: number) => (await (await request("GET", `/liabilities/${id}`)).json()) as Detail;

const pay = async (id: number, body: Record<string, unknown>) => {
  const response = await request("POST", `/liabilities/${id}/payments`, {
    paidOn: daysFromToday(0),
    status: "confirmed",
    ...body,
  });
  expect(response.status).toBe(201);
  return ((await response.json()) as { id: number }).id;
};

describe("/api/liabilities", () => {
  it("creates a liability with its schedule split evenly", async () => {
    const id = await createLoan({ amount: 1_000_00 });
    const loan = await detail(id);
    expect(loan).toMatchObject({
      amount: 1_000_00,
      totalToRepay: 1_000_00,
      balance: { buffer: 0, plannedBuffer: 600_00, paidAmount: 0, arrears: 333_33 },
      note: null,
    });
    expect(
      loan.installments.map(({ seqNo, amount, bufferAmount }) => ({ seqNo, amount, bufferAmount })),
    ).toEqual([
      { seqNo: 1, amount: 333_33, bufferAmount: 200_00 },
      { seqNo: 2, amount: 333_33, bufferAmount: 200_00 },
      { seqNo: 3, amount: 333_34, bufferAmount: 200_00 },
    ]);
    expect(loan.lastDueDate).toBe(loan.installments[2]!.dueDate);

    const audited = await testDb
      .select({ id: auditLog.id })
      .from(auditLog)
      .where(and(eq(auditLog.tableName, "liability_installments"), eq(auditLog.action, "insert")))
      .all();
    expect(audited.length).toBeGreaterThanOrEqual(3);

    const list = (await (await request("GET", "/liabilities")).json()) as {
      id: number;
      counterpartyName: string;
    }[];
    expect(list.find((liability) => liability.id === id)?.counterpartyName).toBe("mBank");
  });

  it("creates a long schedule within D1's parameter limit", async () => {
    const id = await createLoan({ amount: 600_000_00, installmentCount: 120 });
    const loan = await detail(id);
    expect(loan.installments).toHaveLength(120);
    expect(loan.totalToRepay).toBe(600_000_00);
  });

  it("rejects a liability without installments", async () => {
    const response = await request("POST", "/liabilities", {
      kind: "loan",
      counterparty: { name: "mBank", kind: "lender" },
      name: "Bez rat",
      amount: 1_000_00,
      installmentCount: 0,
      firstDueDate: daysFromToday(0),
    });
    expect(response.status).toBe(400);
  });

  it("confirms payments with their buffer and locks covered installments", async () => {
    const id = await createLoan();
    const paymentId = await pay(id, { amount: 1_200_00, status: "planned" });
    expect((await detail(id)).balance).toMatchObject({ paidAmount: 0, unconfirmedCount: 1, buffer: 0 });

    const confirmed = await request("POST", `/liabilities/${id}/payments/${paymentId}/confirm`, {
      bufferAmount: 200_00,
    });
    expect(confirmed.status).toBe(200);
    const loan = await detail(id);
    expect(loan.balance).toMatchObject({
      paidAmount: 1_200_00,
      buffer: 200_00,
      arrears: 0,
      unconfirmedCount: 0,
    });
    expect(loan.payments[0]).toMatchObject({ amount: 1_200_00, bufferAmount: 200_00 });
    expect(loan.installments.map(({ locked, leftToPay }) => ({ locked, leftToPay }))).toEqual([
      { locked: true, leftToPay: 0 },
      { locked: false, leftToPay: 800_00 },
      { locked: false, leftToPay: 1_000_00 },
    ]);

    const [first, second, third] = loan.installments;
    const changeLocked = await request("PUT", `/liabilities/${id}/schedule`, {
      installments: [
        { ...first, amount: 900_00, bufferAmount: 0 },
        { ...second, bufferAmount: 0 },
        { ...third, bufferAmount: 0 },
      ],
    });
    expect(changeLocked.status).toBe(409);
  });

  it("confirms without a body and keeps the buffer part", async () => {
    const id = await createLoan();
    const paymentId = await pay(id, { amount: 1_000_00, bufferAmount: 150_00, status: "planned" });
    expect((await request("POST", `/liabilities/${id}/payments/${paymentId}/confirm`)).status).toBe(200);
    expect((await detail(id)).balance.buffer).toBe(150_00);
  });

  it("withdraws from the buffer, never more than it holds", async () => {
    const id = await createLoan();
    await pay(id, { amount: 1_000_00, bufferAmount: 300_00 });

    const tooMuch = await request("POST", `/liabilities/${id}/buffer-withdrawals`, {
      withdrawnOn: daysFromToday(0),
      amount: 300_01,
    });
    expect(tooMuch.status).toBe(409);

    const withdrawn = await request("POST", `/liabilities/${id}/buffer-withdrawals`, {
      withdrawnOn: daysFromToday(0),
      amount: 100_00,
      note: "Na paliwo",
    });
    expect(withdrawn.status).toBe(201);
    const { id: withdrawalId } = (await withdrawn.json()) as { id: number };
    expect((await detail(id)).balance).toMatchObject({
      buffer: 200_00,
      paidAmount: 1_000_00,
      remainingAmount: 2_000_00,
    });

    const cancel = () => request("POST", `/liabilities/${id}/buffer-withdrawals/${withdrawalId}/cancel`);
    expect((await cancel()).status).toBe(200);
    expect((await cancel()).status).toBe(409);
    const loan = await detail(id);
    expect(loan.balance.buffer).toBe(300_00);
    expect(loan.withdrawals).toEqual([expect.objectContaining({ id: withdrawalId, status: "cancelled" })]);
  });

  it("renumbers the schedule when rows move, are removed or added", async () => {
    const id = await createLoan();
    const [first, second, third] = (await detail(id)).installments;

    const saved = await request("PUT", `/liabilities/${id}/schedule`, {
      installments: [
        { id: third!.id, dueDate: daysFromToday(5), amount: third!.amount, bufferAmount: 0 },
        { id: first!.id, dueDate: first!.dueDate, amount: first!.amount, bufferAmount: 0 },
        { dueDate: daysFromToday(80), amount: 500_00, bufferAmount: 0 },
      ],
    });
    expect(saved.status).toBe(200);
    expect(await saved.json()).toEqual({ deleted: 1, updated: 2, inserted: 1 });

    const after = (await detail(id)).installments;
    expect(after.map(({ id: rowId, seqNo }) => ({ id: rowId, seqNo }))).toEqual([
      { id: first!.id, seqNo: 1 },
      { id: third!.id, seqNo: 2 },
      { id: expect.any(Number), seqNo: 3 },
    ]);
    expect(after.some((row) => row.id === second!.id)).toBe(false);
  });

  it("cancels a planned payment once", async () => {
    const id = await createLoan();
    const payment = await request("POST", `/liabilities/${id}/payments`, {
      paidOn: daysFromToday(0),
      amount: 100_00,
      status: "planned",
    });
    const { id: paymentId } = (await payment.json()) as { id: number };
    expect((await request("POST", `/liabilities/${id}/payments/${paymentId}/cancel`)).status).toBe(200);
    expect((await request("POST", `/liabilities/${id}/payments/${paymentId}/confirm`)).status).toBe(409);
    expect((await detail(id)).payments).toEqual([]);
  });
});
