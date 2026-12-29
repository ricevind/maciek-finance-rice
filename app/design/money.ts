// Amounts are integer minor units (grosze, cents) so sums never pick up float error.
export const formatMoney = (minorUnits: number, currency = "PLN", locale = "pl-PL") =>
  new Intl.NumberFormat(locale, { style: "currency", currency, useGrouping: "always" }).format(
    minorUnits / 100,
  );

export const formatCompactMoney = (minorUnits: number, currency = "PLN", locale = "pl-PL") =>
  new Intl.NumberFormat(locale, { style: "currency", currency, notation: "compact" }).format(
    minorUnits / 100,
  );

/** `1 234,56` or `1234.5` → 123456 minor units; null when empty or not a number. */
export const parseMoney = (text: string): number | null => {
  const cleaned = text.replace(/[\s zł]/g, "").replace(",", ".");
  if (!cleaned || !/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
};
