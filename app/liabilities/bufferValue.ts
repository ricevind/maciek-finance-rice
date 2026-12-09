import { formatMoney } from "@/design/money.ts";

/** Buffer when ahead, arrears ("zaległość") when behind. */
export const bufferValue = (buffer: number | null) =>
  buffer === null
    ? { label: "Bufor", value: "brak", hint: "bez harmonogramu" }
    : buffer < 0
      ? { label: "Zaległość", value: formatMoney(-buffer), tone: "expense" as const }
      : { label: "Bufor", value: formatMoney(buffer), tone: "income" as const };
