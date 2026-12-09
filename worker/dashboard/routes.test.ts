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
    const loan = await request("POST", "/liabilities", {
      kind: "loan",
      counterparty: { name: "Bank", kind: "lender" },
      name: "Kredyt",
      principalAmount: 10_000_00,
      startDate: daysFromToday(-60),
    });
    const { id } = (await loan.json()) as { id: number };
    await request("PUT", `/liabilities/${id}/schedule`, {
      installments: [{ dueDate: daysFromToday(0), amount: 700_00, bufferAmount: 0 }],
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
