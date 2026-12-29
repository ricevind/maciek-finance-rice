import { describe, expect, it } from "vitest";
import { daysFromToday } from "../test/dates.ts";
import { request } from "../test/request.ts";

const issued = (overrides: Record<string, unknown> = {}) => ({
  counterparty: { name: "Budex", kind: "client" },
  status: "issued",
  number: "FV/1/2026",
  issueDate: daysFromToday(-30),
  dueDate: daysFromToday(-5),
  netAmount: 1_000_00,
  vatAmount: 230_00,
  ...overrides,
});

const create = async (body: unknown) => {
  const response = await request("POST", "/invoices", body);
  expect(response.status).toBe(201);
  return ((await response.json()) as { id: number }).id;
};

describe("/api/invoices", () => {
  it("creates an invoice with a new counterparty and computes gross and overdue", async () => {
    const id = await create(issued({ number: "FV/10/2026" }));

    const response = await request("GET", `/invoices/${id}`);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      counterpartyName: "Budex",
      grossAmount: 1_230_00,
      displayStatus: "overdue",
      daysLate: 5,
      note: null,
      documents: [],
    });
  });

  it("reuses an existing counterparty by id", async () => {
    const counterparties = (await (await request("GET", "/counterparties")).json()) as { id: number }[];
    const before = counterparties.length;
    await create(issued({ counterparty: { name: "Agro", kind: "client" }, number: "A/1" }));
    const [agro] = (
      (await (await request("GET", "/counterparties")).json()) as { id: number; name: string }[]
    ).filter((counterparty) => counterparty.name === "Agro");
    await create(issued({ counterparty: { id: agro!.id }, number: "A/2" }));

    const after = (await (await request("GET", "/counterparties")).json()) as unknown[];
    expect(after).toHaveLength(before + 1);
  });

  it("filters, searches and totals the list", async () => {
    await create(issued({ counterparty: { name: "Filtr Sp. z o.o.", kind: "client" }, number: "F/1" }));
    await create(
      issued({
        counterparty: { name: "Filtr Sp. z o.o.", kind: "client" },
        number: "F/2",
        dueDate: daysFromToday(10),
      }),
    );

    const response = await request("GET", "/invoices?filter=overdue&q=Filtr");
    const body = (await response.json()) as {
      count: number;
      totalGross: number;
      items: { number: string }[];
    };
    expect(body.count).toBe(1);
    expect(body.totalGross).toBe(1_230_00);
    expect(body.items[0]!.number).toBe("F/1");
  });

  it("marks an issued invoice as paid and shows days late", async () => {
    const id = await create(issued({ number: "P/1" }));

    const paid = await request("POST", `/invoices/${id}/pay`, { paidOn: daysFromToday(-1) });
    expect(paid.status).toBe(200);
    expect(await (await request("GET", `/invoices/${id}`)).json()).toMatchObject({
      status: "paid",
      displayStatus: "paid",
      daysLate: 4,
    });

    const again = await request("POST", `/invoices/${id}/pay`, { paidOn: daysFromToday(0) });
    expect(again.status).toBe(409);
  });

  it("creates an expected invoice without number or dates", async () => {
    const id = await create({
      counterparty: { name: "Przyszły klient", kind: "client" },
      status: "expected",
      expectedDate: daysFromToday(20),
      netAmount: 500_00,
    });
    expect(await (await request("GET", `/invoices/${id}`)).json()).toMatchObject({
      displayStatus: "expected",
      number: null,
    });
  });

  it("rejects an issued invoice without a number", async () => {
    const response = await request("POST", "/invoices", issued({ number: null }));
    expect(response.status).toBe(400);
  });

  it("rejects a duplicate number for the same counterparty", async () => {
    await create(issued({ counterparty: { name: "Dup", kind: "client" }, number: "D/1" }));
    const list = (await (await request("GET", "/counterparties")).json()) as { id: number; name: string }[];
    const dup = list.find((counterparty) => counterparty.name === "Dup")!;
    const response = await request(
      "POST",
      "/invoices",
      issued({ counterparty: { id: dup.id }, number: "D/1" }),
    );
    expect(response.status).toBe(409);
  });
});
