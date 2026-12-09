/** The company works in Polish time; "today" and "this month" follow Europe/Warsaw. */
const TIME_ZONE = "Europe/Warsaw";

/** Today's calendar date as `YYYY-MM-DD`. */
export const today = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, dateStyle: "short" }).format(now);

/** `YYYY-MM` of a `YYYY-MM-DD` date. */
export const monthOf = (date: string) => date.slice(0, 7);

/** First and last calendar date of a `YYYY-MM` month. */
export const monthBounds = (month: string) => {
  const [year, monthIndex] = month.split("-").map(Number) as [number, number];
  const lastDay = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate();
  return { first: `${month}-01`, last: `${month}-${String(lastDay).padStart(2, "0")}` };
};

/** Whole days from `from` to `to` (both `YYYY-MM-DD`). */
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
