import type { InferResponseType } from "hono/client";
import type { apiClient } from "../api-client.ts";

type Dashboard = InferResponseType<typeof apiClient.api.dashboard.$get, 200>;
type InvoiceList = InferResponseType<typeof apiClient.api.invoices.$get, 200>;
type InvoiceDetail = InferResponseType<(typeof apiClient.api.invoices)[":id"]["$get"], 200>;
type ExpenseMonth = InferResponseType<typeof apiClient.api.expenses.$get, 200>;
type LiabilityDetail = InferResponseType<(typeof apiClient.api.liabilities)[":id"]["$get"], 200>;
type Counterparties = InferResponseType<typeof apiClient.api.counterparties.$get, 200>;
type Categories = InferResponseType<(typeof apiClient.api)["expense-categories"]["$get"], 200>;

export const MONTH = "2026-12";

export const counterparties: Counterparties = [
  { id: 1, kind: "client", name: "Budex Sp. z o.o.", taxId: "5213456789", email: null },
  { id: 2, kind: "client", name: "Agro-Rol", taxId: null, email: null },
  { id: 3, kind: "lender", name: "mBank", taxId: null, email: null },
  { id: 4, kind: "vendor", name: "Orlen", taxId: null, email: null },
];

export const categories: Categories = [
  { id: 1, code: "zus", name: "ZUS" },
  { id: 2, code: "tax_office", name: "Urząd Skarbowy" },
  { id: 3, code: "salary", name: "Wynagrodzenia pracowników" },
  { id: 4, code: "owner_draw", name: "Wypłata właściciela" },
  { id: 5, code: "company", name: "Wydatki firmowe" },
  { id: 6, code: "machines", name: "Maszyny" },
  { id: 7, code: "fuel", name: "Paliwo" },
];

const invoice = (
  id: number,
  counterpartyId: number,
  number: string | null,
  status: "expected" | "issued" | "paid",
  dueDate: string | null,
  netAmount: number,
  display: { displayStatus: InvoiceList["items"][number]["displayStatus"]; daysLate: number | null },
): InvoiceList["items"][number] => ({
  id,
  number,
  title: number ?? "Faktura",
  status,
  issueDate: dueDate ? "2026-11-01" : null,
  dueDate,
  expectedDate: status === "expected" ? "2026-12-30" : null,
  paidOn: status === "paid" ? "2026-12-05" : null,
  currency: "PLN",
  netAmount,
  vatAmount: Math.round(netAmount * 0.23),
  grossAmount: netAmount + Math.round(netAmount * 0.23),
  counterpartyId,
  counterpartyName: counterparties.find((counterparty) => counterparty.id === counterpartyId)!.name,
  ...display,
});

export const invoices: InvoiceList["items"] = [
  invoice(1, 1, "FV/41/2026", "issued", "2026-11-27", 12_000_00, { displayStatus: "overdue", daysLate: 12 }),
  invoice(2, 2, "FV/44/2026", "issued", "2026-12-18", 4_500_00, { displayStatus: "issued", daysLate: null }),
  invoice(3, 2, "FV/39/2026", "paid", "2026-11-13", 9_000_00, { displayStatus: "paid", daysLate: 22 }),
  invoice(4, 1, null, "expected", null, 15_000_00, { displayStatus: "expected", daysLate: null }),
];

export const invoiceList: InvoiceList = {
  items: invoices,
  count: invoices.length,
  totalGross: invoices.reduce((sum, item) => sum + item.grossAmount, 0),
};

export const invoiceDetail = (id: number): InvoiceDetail => ({
  ...(invoices.find((item) => item.id === id) ?? invoices[0]!),
  description: null,
  source: "manual",
  note: null,
  documents: [],
});

export const expenseMonth: ExpenseMonth = {
  month: MONTH,
  items: [
    {
      id: 1,
      title: "ZUS za listopad",
      status: "planned",
      periodMonth: MONTH,
      dueDate: "2026-12-15",
      paidOn: null,
      currency: "PLN",
      amount: 1_800_00,
      categoryId: 1,
      categoryCode: "zus",
      categoryName: "ZUS",
      counterpartyId: null,
      counterpartyName: null,
    },
    {
      id: 2,
      title: "Paliwo do koparki",
      status: "paid",
      periodMonth: MONTH,
      dueDate: null,
      paidOn: "2026-12-04",
      currency: "PLN",
      amount: 2_350_00,
      categoryId: 7,
      categoryCode: "fuel",
      categoryName: "Paliwo",
      counterpartyId: 4,
      counterpartyName: "Orlen",
    },
  ],
  total: 4_150_00,
  paid: 2_350_00,
  toPay: 1_800_00,
  byCategory: [
    { categoryId: 7, code: "fuel", name: "Paliwo", amount: 2_350_00 },
    { categoryId: 1, code: "zus", name: "ZUS", amount: 1_800_00 },
  ],
};

const installments: LiabilityDetail["installments"] = Array.from({ length: 12 }, (_, index) => {
  const paid = index < 5;
  return {
    id: index + 1,
    liabilityId: 1,
    seqNo: index + 1,
    dueDate: `${index < 3 ? 2026 : 2027}-${String(((index + 9) % 12) + 1).padStart(2, "0")}-10`,
    amount: 5_600_00,
    bufferAmount: 400_00,
    leftToPay: paid ? 0 : index === 5 ? 400_00 : 5_600_00,
    locked: paid,
  };
});

export const liability: LiabilityDetail = {
  id: 1,
  kind: "loan",
  status: "active",
  name: "Kredyt na koparkę",
  currency: "PLN",
  amount: 67_200_00,
  totalToRepay: 67_200_00,
  startDate: "2026-02-10",
  endDate: null,
  description: null,
  counterpartyId: 3,
  counterpartyName: "mBank",
  lastDueDate: installments.at(-1)!.dueDate,
  balance: {
    totalToRepay: 67_200_00,
    paidAmount: 33_200_00,
    remainingAmount: 34_000_00,
    unconfirmedCount: 1,
    unconfirmedAmount: 6_000_00,
    buffer: 1_200_00,
    plannedBuffer: 4_800_00,
    arrears: 0,
    nextInstallment: { seqNo: 6, dueDate: "2027-02-10", leftToPay: 400_00, bufferAmount: 400_00 },
  },
  installments,
  payments: [
    {
      id: 1,
      liabilityId: 1,
      installmentId: null,
      status: "confirmed",
      paidOn: "2026-12-01",
      amount: 33_200_00,
      bufferAmount: 2_000_00,
      confirmedAt: "2026-12-01T10:00:00.000Z",
      note: null,
    },
    {
      id: 2,
      liabilityId: 1,
      installmentId: null,
      status: "planned",
      paidOn: "2026-12-09",
      amount: 5_600_00,
      bufferAmount: 400_00,
      confirmedAt: null,
      note: null,
    },
  ],
  withdrawals: [
    {
      id: 1,
      liabilityId: 1,
      status: "done",
      withdrawnOn: "2026-11-20",
      amount: 800_00,
      note: "Naprawa koparki",
    },
  ],
  note: {
    id: 1,
    body: "Bank zgodził się na wakacje kredytowe w lutym.",
    updatedAt: "2026-12-03T12:00:00.000Z",
    updatedBy: "Maciek",
    earlierVersions: 1,
  },
};

const {
  installments: _installments,
  payments: _payments,
  withdrawals: _withdrawals,
  note: _note,
  ...liabilitySummary
} = liability;
export { liabilitySummary };

export const dashboard: Dashboard = {
  month: MONTH,
  today: "2026-12-09",
  income: {
    toReceive: invoices[0]!.grossAmount + invoices[1]!.grossAmount,
    received: invoices[2]!.grossAmount,
    onTime: invoices[1]!.grossAmount,
    overdue: invoices[0]!.grossAmount,
    overdueCount: 1,
    unpaidInvoices: invoices.slice(0, 2),
  },
  expenses: {
    total: expenseMonth.total,
    paid: expenseMonth.paid,
    toPay: expenseMonth.toPay,
    byCategory: expenseMonth.byCategory,
  },
  installments: {
    leftToPay: 400_00,
    unconfirmedCount: 1,
    items: [
      {
        liabilityId: 1,
        liabilityName: liability.name,
        installmentId: 6,
        seqNo: 6,
        dueDate: "2026-12-10",
        amount: 5_600_00,
        leftToPay: 400_00,
      },
    ],
  },
  liabilities: [liabilitySummary],
};
