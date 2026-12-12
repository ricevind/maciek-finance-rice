import { describe, expect, it } from "vitest";
import { fakeFinance, fakeServer, props } from "./testing.ts";
import { registerFinanceTools } from "./tools.ts";

const setup = (answers = {}, scopes?: string[], version?: number) => {
  const finance = fakeFinance(answers, version);
  const mcp = fakeServer();
  registerFinanceTools(mcp.server, props(scopes), { FINANCE: finance.binding } as unknown as Env);
  return { ...mcp, calls: finance.calls };
};

const identity = { sub: "access-sub-1", email: "ada@example.com" };

describe("finance tools", () => {
  it("registers only read tools without finance:write", () => {
    const { tools } = setup({}, ["finance:read"]);
    expect([...tools.keys()].every((name) => name.startsWith("finance_"))).toBe(true);
    expect(tools.has("finance_get_dashboard")).toBe(true);
    expect(tools.has("finance_create_invoice")).toBe(false);
    expect([...tools.values()].every((tool) => tool.config.annotations?.readOnlyHint)).toBe(true);
  });

  it("registers write tools with finance:write and nothing without a finance scope", () => {
    const { tools } = setup();
    expect(tools.has("finance_create_expense")).toBe(true);
    expect(tools.get("finance_cancel_liability_payment")?.config.annotations?.destructiveHint).toBe(true);
    expect(tools.get("finance_set_liability_schedule")?.config.annotations?.destructiveHint).toBe(true);
    expect(setup({}, ["other:read"]).tools.size).toBe(0);
  });

  it("calls the app as the signed-in person", async () => {
    const { call, calls } = setup({ getInvoice: { ok: true, data: { id: 3, grossAmount: 123_00 } } });
    const result = await call("finance_get_invoice", { invoiceId: 3 });
    expect(calls).toEqual([{ method: "getInvoice", args: [identity, 3] }]);
    expect(JSON.parse(result.text)).toEqual({ id: 3, grossAmount: 123_00 });
  });

  it("passes write input through in grosze and maps a note's record", async () => {
    const { call, calls } = setup();
    await call("finance_create_expense", {
      category: { name: "Paliwo" },
      title: "Tankowanie",
      amount: 321_00,
      periodMonth: "2026-12",
      status: "planned",
    });
    await call("finance_add_liability_payment", {
      liabilityId: 4,
      paidOn: "2026-12-10",
      amount: 250_00,
      status: "confirmed",
    });
    await call("finance_save_note", { recordType: "liability", recordId: 4, body: "Umowa" });
    expect(calls).toEqual([
      {
        method: "createExpense",
        args: [
          identity,
          {
            category: { name: "Paliwo" },
            title: "Tankowanie",
            amount: 321_00,
            periodMonth: "2026-12",
            status: "planned",
          },
        ],
      },
      {
        method: "addPayment",
        args: [identity, 4, { paidOn: "2026-12-10", amount: 250_00, status: "confirmed" }],
      },
      { method: "saveNote", args: [identity, { liabilityId: 4 }, "Umowa"] },
    ]);
  });

  it("turns the app's refusals into tool errors with its message", async () => {
    const { call } = setup({ getInvoice: { ok: false, status: 404, error: "Invoice not found" } });
    expect(await call("finance_get_invoice", { invoiceId: 9 })).toEqual({
      isError: true,
      text: "maciek-finance answered 404: Invoice not found",
    });
  });

  it("never passes on an answer outside the contract", async () => {
    const { call } = setup({ listLiabilities: { rows: [] } });
    expect(await call("finance_list_liabilities")).toEqual({
      isError: true,
      text: "maciek-finance-rice answered outside its contract",
    });
  });

  it("refuses to work with an older app contract", async () => {
    const { call, calls } = setup({}, undefined, 0);
    const result = await call("finance_list_liabilities");
    expect(result.isError).toBe(true);
    expect(result.text).toContain("deploy the app first");
    expect(calls).toEqual([]);
  });

  it("hides outages behind a short message", async () => {
    const { call } = setup({ listLiabilities: new Error("binding down") });
    expect(await call("finance_list_liabilities")).toEqual({
      isError: true,
      text: "maciek-finance could not be reached. Try again in a moment.",
    });
  });
});
