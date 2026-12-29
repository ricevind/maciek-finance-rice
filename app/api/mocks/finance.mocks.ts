import { HttpResponse, http, type RequestHandler } from "msw";
import {
  categories,
  counterparties,
  dashboard,
  expenseMonth,
  invoiceDetail,
  invoiceList,
  liability,
  liabilitySummary,
} from "./finance.fixtures.ts";

const ok = () => HttpResponse.json({ id: 1 });

export const financeHandlers = (): RequestHandler[] => [
  http.get("/api/dashboard", () => HttpResponse.json(dashboard)),
  http.get("/api/counterparties", () => HttpResponse.json(counterparties)),
  http.get("/api/expense-categories", () => HttpResponse.json(categories)),
  http.get("/api/invoices", () => HttpResponse.json(invoiceList)),
  http.get("/api/invoices/:id", ({ params }) => HttpResponse.json(invoiceDetail(Number(params.id)))),
  http.post("/api/invoices", () => HttpResponse.json({ id: 99 }, { status: 201 })),
  http.post("/api/invoices/:id/pay", ok),
  http.get("/api/expenses", () => HttpResponse.json(expenseMonth)),
  http.get("/api/expenses/:id", ({ params }) =>
    HttpResponse.json({
      ...(expenseMonth.items.find((item) => item.id === Number(params.id)) ?? expenseMonth.items[0]!),
      description: null,
      note: null,
    }),
  ),
  http.post("/api/expenses", () => HttpResponse.json({ id: 99 }, { status: 201 })),
  http.post("/api/expenses/:id/pay", ok),
  http.get("/api/liabilities", () => HttpResponse.json([liabilitySummary])),
  http.get("/api/liabilities/:id", () => HttpResponse.json(liability)),
  http.post("/api/liabilities", () => HttpResponse.json({ id: 1 }, { status: 201 })),
  http.put("/api/liabilities/:id/schedule", () => HttpResponse.json({ deleted: 0, updated: 0, inserted: 0 })),
  http.post("/api/liabilities/:id/payments", () => HttpResponse.json({ id: 3 }, { status: 201 })),
  http.post("/api/liabilities/:id/payments/:paymentId/:action", ok),
  http.post("/api/liabilities/:id/buffer-withdrawals", () => HttpResponse.json({ id: 2 }, { status: 201 })),
  http.post("/api/liabilities/:id/buffer-withdrawals/:withdrawalId/cancel", ok),
  http.put("/api/notes", () => HttpResponse.json(liability.note)),
  http.get("/api/notes/:id/history", () =>
    HttpResponse.json([
      { id: 2, occurredAt: "2026-12-03T12:00:00.000Z", author: "Maciek", body: liability.note!.body },
      {
        id: 1,
        occurredAt: "2026-12-01T09:00:00.000Z",
        author: "Maciek",
        body: "Zapytać o wakacje kredytowe.",
      },
    ]),
  ),
];
