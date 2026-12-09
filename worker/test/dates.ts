import { today } from "../finance/dates.ts";

/** `YYYY-MM-DD` that many days from today (Warsaw). */
export const daysFromToday = (days: number) => today(new Date(Date.now() + days * 86_400_000));
