import { z } from "zod";

export const isoDate = z.iso.date();
export const isoMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Expected YYYY-MM");
/** Integer minor units. */
export const minorUnits = z.number().int().nonnegative().max(1_000_000_000_00);
export const positiveMinorUnits = minorUnits.positive();
export const idParam = z.object({ id: z.coerce.number().int().positive() });
export const name = z.string().trim().min(1).max(200);
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => value || null);

export const counterpartyKind = z.enum([
  "client",
  "lender",
  "vendor",
  "institution",
  "employee",
  "owner",
  "other",
]);

/** An existing counterparty, or a new one created together with the record. */
export const counterpartyRef = z.union([
  z.object({ id: z.number().int().positive() }),
  z.object({ name, kind: counterpartyKind }),
]);
export type CounterpartyRef = z.infer<typeof counterpartyRef>;

/** An existing expense category, or a new one created by name together with the expense. */
export const categoryRef = z.union([z.object({ id: z.number().int().positive() }), z.object({ name })]);
export type CategoryRef = z.infer<typeof categoryRef>;
