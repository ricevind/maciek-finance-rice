// Amounts are integer minor units (grosze, cents) so sums never pick up float error.
export const formatMoney = (minorUnits: number, currency = "PLN", locale = "pl-PL") =>
  new Intl.NumberFormat(locale, { style: "currency", currency }).format(minorUnits / 100);

export const formatCompactMoney = (minorUnits: number, currency = "PLN", locale = "pl-PL") =>
  new Intl.NumberFormat(locale, { style: "currency", currency, notation: "compact" }).format(
    minorUnits / 100,
  );
