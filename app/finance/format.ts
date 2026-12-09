import type { StatusTone } from "@/design/StatusBadge.tsx";

const TIME_ZONE = "Europe/Warsaw";

/** Today as `YYYY-MM-DD` in Polish time. */
export const todayIso = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, dateStyle: "short" }).format(now);

export const currentMonth = () => todayIso().slice(0, 7);

const asUtc = (date: string) => new Date(`${date}T12:00:00Z`);

/** `2026-12-09` → `9 gru 2026`. */
export const formatDate = (date: string | null | undefined) =>
  date
    ? new Intl.DateTimeFormat("pl-PL", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(asUtc(date))
    : "brak";

/** `2026-12-09` → `9 gru`. */
export const formatDay = (date: string) =>
  new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short", timeZone: "UTC" }).format(asUtc(date));

/** `2026-12` → `grudzień 2026`. */
export const formatMonth = (month: string) =>
  new Intl.DateTimeFormat("pl-PL", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    asUtc(`${month}-15`),
  );

export const shiftMonth = (month: string, by: number) => {
  const [year, monthIndex] = month.split("-").map(Number) as [number, number];
  const date = new Date(Date.UTC(year, monthIndex - 1 + by, 1));
  return date.toISOString().slice(0, 7);
};

export const addDays = (date: string, days: number) => {
  const next = asUtc(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
};

/** Same day of month `by` months later, clamped to the month's last day. */
export const addMonths = (date: string, by: number, dayOfMonth = Number(date.slice(8, 10))) => {
  const [year, month] = date.split("-").map(Number) as [number, number];
  const target = new Date(Date.UTC(year, month - 1 + by, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(dayOfMonth, lastDay));
  return target.toISOString().slice(0, 10);
};

/** Polish plural: `plural(5, ["rata", "raty", "rat"])` → `rat`. */
export const plural = (count: number, [one, few, many]: [string, string, string]) => {
  if (count === 1) return one;
  const lastTwo = count % 100;
  const last = count % 10;
  return last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? few : many;
};

export const countOf = (count: number, forms: [string, string, string]) => `${count} ${plural(count, forms)}`;

export const daysLateText = (days: number) => `${countOf(days, ["dzień", "dni", "dni"])} po terminie`;

type Status = { label: string; tone: StatusTone };

export const invoiceStatus: Record<"expected" | "issued" | "overdue" | "paid" | "cancelled", Status> = {
  overdue: { label: "Przeterminowana", tone: "negative" },
  issued: { label: "Wystawiona", tone: "neutral" },
  expected: { label: "Oczekiwana", tone: "outline" },
  paid: { label: "Zapłacona", tone: "positive" },
  cancelled: { label: "Anulowana", tone: "muted" },
};

export const expenseStatus: Record<"planned" | "paid" | "cancelled", Status> = {
  planned: { label: "Plan", tone: "warning" },
  paid: { label: "Zapłacony", tone: "positive" },
  cancelled: { label: "Anulowany", tone: "muted" },
};

export const paymentStatus: Record<"planned" | "confirmed" | "cancelled", Status> = {
  planned: { label: "Do potwierdzenia", tone: "warning" },
  confirmed: { label: "Potwierdzona", tone: "positive" },
  cancelled: { label: "Anulowana", tone: "muted" },
};

export const liabilityKindLabel: Record<"loan" | "installment_purchase" | "leasing" | "other", string> = {
  loan: "Kredyt",
  installment_purchase: "Zakup na raty",
  leasing: "Leasing",
  other: "Inne",
};

export const counterpartyKindLabel: Record<
  "client" | "lender" | "vendor" | "institution" | "employee" | "owner" | "other",
  string
> = {
  client: "Klient",
  lender: "Kredytodawca",
  vendor: "Dostawca",
  institution: "Instytucja",
  employee: "Pracownik",
  owner: "Właściciel",
  other: "Inny",
};

/** Basis points → `7,9%`. */
export const formatRate = (basisPoints: number | null) =>
  basisPoints === null
    ? "brak"
    : `${(basisPoints / 100).toLocaleString("pl-PL", { maximumFractionDigits: 2 })}%`;
