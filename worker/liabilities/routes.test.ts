import { describe, expect, it } from "vitest";
import { daysFromToday } from "../test/dates.ts";
import { request } from "../test/request.ts";

type Detail = {
  balance: { paidAmount: number; buffer: number | null; unconfirmedCount: number; nextInstallment: unknown };
  installments: {
    id: number;
    seqNo: number;
    dueDate: string;
    amount: number;
    locked: boolean;
    leftToPay: number;
  }[];
  payments: { id: number; status: string }[];
  note: unknown;
};

const createLoan = async () => {
  const response = await request("POST", "/liabilities", {
    kind: "loan",
    counterparty: { name: "mBank", kind: "lender" },
    name: "Kredyt na koparkę",
    principalAmount: 30_000_00,
    totalToRepay: 3_000_00,
    startDate: daysFromToday(-40),
  });
  expect(response.status).toBe(201);
  return ((await response.json()) as { id: number }).id;
};

const detail = async (id: number) => (await (await request("GET", `/liabilities/${id}`)).json()) as Detail;

const threeInstallments = [
  { dueDate: daysFromToday(-10), amount: 1_000_00, bufferAmount: 200_00 },
  { dueDate: daysFromToday(20), amount: 1_000_00, bufferAmount: 200_00 },
  { dueDate: daysFromToday(50), amount: 1_000_00, bufferAmount: 200_00 },
];

describe("/api/liabilities", () => {
  it("creates a liability without a schedule", async () => {
    const id = await createLoan();
    const loan = await detail(id);
    expect(loan).toMatchObject({ installments: [], balance: { buffer: null, paidAmount: 0 }, note: null });

    const list = (await (await request("GET", "/liabilities")).json()) as {
      id: number;
      counterpartyName: string;
    }[];
    expect(list.find((liability) => liability.id === id)?.counterpartyName).toBe("mBank");
  });

  it("creates a schedule, confirms payments and locks covered installments", async () => {
    const id = await createLoan();
    const created = await request("PUT", `/liabilities/${id}/schedule`, { installments: threeInstallments });
    expect(await created.json()).toEqual({ deleted: 0, updated: 0, inserted: 3 });

    const payment = await request("POST", `/liabilities/${id}/payments`, {
      paidOn: daysFromToday(-10),
      amount: 1_200_00,
      status: "planned",
    });
    const { id: paymentId } = (await payment.json()) as { id: number };
    expect((await detail(id)).balance).toMatchObject({
      paidAmount: 0,
      unconfirmedCount: 1,
      buffer: -1_000_00,
    });

    expect((await request("POST", `/liabilities/${id}/payments/${paymentId}/confirm`)).status).toBe(200);
    const loan = await detail(id);
    expect(loan.balance).toMatchObject({ paidAmount: 1_200_00, buffer: 200_00, unconfirmedCount: 0 });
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

  it("renumbers the schedule when rows move, are removed or added", async () => {
    const id = await createLoan();
    await request("PUT", `/liabilities/${id}/schedule`, { installments: threeInstallments });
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
