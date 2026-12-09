import { describe, expect, it } from "vitest";
import { daysFromToday } from "../test/dates.ts";
import { request } from "../test/request.ts";

describe("/api/dashboard", () => {
  it("splits income, expenses and installments for the month", async () => {
    await request("POST", "/invoices", {
      counterparty: { name: "Klient", kind: "client" },
      status: "issued",
      number: "D/1",
      issueDate: daysFromToday(-40),
      dueDate: daysFromToday(-3),
      netAmount: 1_000_00,
    });
    await request("POST", "/liabilities", {
      kind: "loan",
      counterparty: { name: "Bank", kind: "lender" },
      name: "Kredyt",
      amount: 700_00,
      installmentCount: 1,
      firstDueDate: daysFromToday(0),
    });

    const response = await request("GET", "/dashboard");
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      income: { overdue: number; overdueCount: number; toReceive: number };
      installments: { leftToPay: number; items: unknown[] };
      liabilities: unknown[];
      expenses: { total: number };
    };
    expect(body.income).toMatchObject({ overdue: 1_000_00, overdueCount: 1 });
    expect(body.income.toReceive).toBeGreaterThanOrEqual(1_000_00);
    expect(body.installments).toMatchObject({
      leftToPay: 700_00,
      items: [expect.objectContaining({ liabilityName: "Kredyt" })],
    });
    expect(body.liabilities).toHaveLength(1);
  });
});
