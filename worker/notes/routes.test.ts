import { describe, expect, it } from "vitest";
import { daysFromToday } from "../test/dates.ts";
import { request } from "../test/request.ts";

const createExpense = async () => {
  const response = await request("POST", "/expenses", {
    category: { name: "ZUS" },
    title: "ZUS",
    amount: 1_00,
    periodMonth: daysFromToday(0).slice(0, 7),
    status: "planned",
  });
  return ((await response.json()) as { id: number }).id;
};

describe("/api/notes", () => {
  it("keeps one note per record with its history", async () => {
    const expenseId = await createExpense();
    const target = { expenseId };

    const first = await request("PUT", "/notes", { target, body: "Rozłożone na raty" });
    expect(await first.json()).toMatchObject({
      body: "Rozłożone na raty",
      earlierVersions: 0,
      updatedBy: "dev@localhost",
    });

    const second = await request("PUT", "/notes", { target, body: "Zapłacone w całości" });
    const note = (await second.json()) as { id: number; earlierVersions: number };
    expect(note.earlierVersions).toBe(1);

    const history = (await (await request("GET", `/notes/${note.id}/history`)).json()) as { body: string }[];
    expect(history.map((version) => version.body)).toEqual(["Zapłacone w całości", "Rozłożone na raty"]);

    expect(await (await request("GET", `/expenses/${expenseId}`)).json()).toMatchObject({
      note: { body: "Zapłacone w całości" },
    });
  });

  it("deletes the note when the body is emptied", async () => {
    const expenseId = await createExpense();
    await request("PUT", "/notes", { target: { expenseId }, body: "x" });
    const cleared = await request("PUT", "/notes", { target: { expenseId }, body: "  " });
    expect(await cleared.json()).toBeNull();
  });
});
