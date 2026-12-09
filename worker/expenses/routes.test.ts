import { describe, expect, it } from "vitest";
import { monthOf } from "../finance/dates.ts";
import { daysFromToday } from "../test/dates.ts";
import { request } from "../test/request.ts";

const month = monthOf(daysFromToday(0));

const create = async (body: Record<string, unknown>) => {
  const response = await request("POST", "/expenses", {
    title: "Wydatek",
    amount: 100_00,
    periodMonth: month,
    status: "planned",
    ...body,
  });
  expect(response.status).toBe(201);
  return ((await response.json()) as { id: number }).id;
};

type Categories = { id: number; code: string; name: string }[];
const categories = async () => (await (await request("GET", "/expense-categories")).json()) as Categories;

describe("/api/expenses", () => {
  it("lists the seeded categories", async () => {
    expect((await categories()).map((category) => category.code)).toEqual(
      expect.arrayContaining(["zus", "tax_office", "salary", "owner_draw", "company", "machines", "fuel"]),
    );
  });

  it("creates a category from a typed name and reuses it ignoring case", async () => {
    await create({ category: { name: "Części zamienne" } });
    await create({ category: { name: "części ZAMIENNE" } });

    const created = (await categories()).filter((category) => category.code.startsWith("czesci_zamienne"));
    expect(created).toHaveLength(1);
    expect(created[0]!.name).toBe("Części zamienne");
  });

  it("finds or creates a category by name", async () => {
    const response = await request("POST", "/expense-categories", { name: "paliwo" });
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ code: "fuel", name: "Paliwo" });
  });

  it("totals a month by status and category and marks an expense paid", async () => {
    const zus = (await categories()).find((category) => category.code === "zus")!;
    const fuel = (await categories()).find((category) => category.code === "fuel")!;
    const planned = await create({ category: { id: zus.id }, amount: 1_600_00 });
    await create({
      category: { id: fuel.id },
      counterparty: { name: "Orlen", kind: "vendor" },
      amount: 400_00,
      status: "paid",
      paidOn: daysFromToday(0),
    });

    const before = (await (await request("GET", `/expenses?month=${month}`)).json()) as {
      paid: number;
      toPay: number;
      byCategory: { code: string; amount: number }[];
    };
    expect(before.byCategory.find((category) => category.code === "zus")?.amount).toBeGreaterThanOrEqual(
      1_600_00,
    );

    expect((await request("POST", `/expenses/${planned}/pay`, { paidOn: daysFromToday(0) })).status).toBe(
      200,
    );
    const after = (await (await request("GET", `/expenses?month=${month}`)).json()) as typeof before;
    expect(after.paid - before.paid).toBe(1_600_00);
    expect(before.toPay - after.toPay).toBe(1_600_00);

    expect(await (await request("GET", `/expenses/${planned}`)).json()).toMatchObject({
      status: "paid",
      categoryName: "ZUS",
    });
  });

  it("requires paidOn for a paid expense", async () => {
    const response = await request("POST", "/expenses", {
      category: { name: "ZUS" },
      title: "ZUS",
      amount: 1_00,
      periodMonth: month,
      status: "paid",
    });
    expect(response.status).toBe(400);
  });
});
