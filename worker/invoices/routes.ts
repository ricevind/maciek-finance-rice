import { zValidator } from "@hono/zod-validator";
import { and, asc, desc, eq, gte, isNull, like, lt, lte, or, sql, type SQL } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import type { CurrentUserEnv } from "../auth/current-user.ts";
import { authoredBy } from "../db/audit.ts";
import { createDb } from "../db/client.ts";
import { isUniqueViolation } from "../db/errors.ts";
import { counterparties, documentLinks, documents, invoices } from "../db/schema.ts";
import { today } from "../finance/dates.ts";
import { asBatch, resolveCounterparty } from "../finance/refs.ts";
import { counterpartyRef, idParam, isoDate, minorUnits, optionalText } from "../finance/validation.ts";
import { noteFor } from "../notes/note.ts";
import { invoiceDisplay } from "./invoice-status.ts";

export const invoiceFilters = ["all", "unpaid", "overdue", "expected", "paid"] as const;

const listQuery = z.object({
  filter: z.enum(invoiceFilters).default("all"),
  q: z.string().trim().max(100).optional(),
});

const createInvoiceBody = z
  .object({
    counterparty: counterpartyRef,
    status: z.enum(["expected", "issued", "paid"]),
    number: optionalText(100),
    title: optionalText(200),
    issueDate: isoDate.nullish(),
    dueDate: isoDate.nullish(),
    expectedDate: isoDate.nullish(),
    paidOn: isoDate.nullish(),
    netAmount: minorUnits,
    vatAmount: minorUnits.default(0),
    description: optionalText(2000),
  })
  .superRefine((invoice, ctx) => {
    if (invoice.status !== "expected") {
      if (!invoice.number) ctx.addIssue({ code: "custom", path: ["number"], message: "Required" });
      if (!invoice.issueDate) ctx.addIssue({ code: "custom", path: ["issueDate"], message: "Required" });
      if (!invoice.dueDate) ctx.addIssue({ code: "custom", path: ["dueDate"], message: "Required" });
    }
    if (invoice.status === "paid" && !invoice.paidOn) {
      ctx.addIssue({ code: "custom", path: ["paidOn"], message: "Required" });
    }
  });

const invoiceColumns = {
  id: invoices.id,
  number: invoices.number,
  title: invoices.title,
  status: invoices.status,
  issueDate: invoices.issueDate,
  dueDate: invoices.dueDate,
  expectedDate: invoices.expectedDate,
  paidOn: invoices.paidOn,
  currency: invoices.currency,
  netAmount: invoices.netAmount,
  vatAmount: invoices.vatAmount,
  grossAmount: invoices.grossAmount,
  counterpartyId: counterparties.id,
  counterpartyName: counterparties.name,
};

const filterCondition = (filter: (typeof invoiceFilters)[number], day: string): SQL | undefined => {
  switch (filter) {
    case "unpaid":
      return eq(invoices.status, "issued");
    case "overdue":
      return and(eq(invoices.status, "issued"), lt(invoices.dueDate, day));
    case "expected":
      return eq(invoices.status, "expected");
    case "paid":
      return eq(invoices.status, "paid");
    case "all":
      return undefined;
  }
};

const invoiceDate = sql`coalesce(${invoices.dueDate}, ${invoices.expectedDate}, ${invoices.issueDate})`;

export const invoiceRoutes = new Hono<CurrentUserEnv>()
  .get("/", zValidator("query", listQuery), async (c) => {
    const { filter, q } = c.req.valid("query");
    const day = today();
    const ascending = filter === "unpaid" || filter === "overdue" || filter === "expected";
    const rows = await createDb(c.env.DB)
      .select(invoiceColumns)
      .from(invoices)
      .innerJoin(counterparties, eq(counterparties.id, invoices.counterpartyId))
      .where(
        and(
          isNull(invoices.deletedAt),
          filterCondition(filter, day),
          q ? or(like(counterparties.name, `%${q}%`), like(invoices.number, `%${q}%`)) : undefined,
        ),
      )
      .orderBy(ascending ? asc(invoiceDate) : desc(invoiceDate), desc(invoices.id));
    const items = rows.map((row) => ({ ...row, ...invoiceDisplay(row, day) }));
    return c.json({
      items,
      count: items.length,
      totalGross: items.reduce((total, item) => total + item.grossAmount, 0),
    });
  })
  .get("/:id", zValidator("param", idParam), async (c) => {
    const { id } = c.req.valid("param");
    const db = createDb(c.env.DB);
    const invoice = await db
      .select({ ...invoiceColumns, description: invoices.description, source: invoices.source })
      .from(invoices)
      .innerJoin(counterparties, eq(counterparties.id, invoices.counterpartyId))
      .where(and(eq(invoices.id, id), isNull(invoices.deletedAt)))
      .get();
    if (!invoice) throw new HTTPException(404, { message: "Invoice not found" });
    const files = await db
      .select({ id: documents.id, filename: documents.originalFilename, mimeType: documents.mimeType })
      .from(documentLinks)
      .innerJoin(documents, eq(documents.id, documentLinks.documentId))
      .where(and(eq(documentLinks.invoiceId, id), isNull(documentLinks.deletedAt)));
    return c.json({
      ...invoice,
      ...invoiceDisplay(invoice, today()),
      note: await noteFor(db, { invoiceId: id }),
      documents: files,
    });
  })
  .post("/", zValidator("json", createInvoiceBody), async (c) => {
    const input = c.req.valid("json");
    const userId = c.get("userId");
    const db = createDb(c.env.DB);
    const counterparty = resolveCounterparty(db, input.counterparty, userId);
    const insert = db
      .insert(invoices)
      .values({
        counterpartyId: counterparty.id,
        status: input.status,
        number: input.number,
        title: input.title ?? input.number ?? "Faktura",
        issueDate: input.issueDate ?? null,
        dueDate: input.dueDate ?? null,
        expectedDate: input.expectedDate ?? null,
        paidOn: input.status === "paid" ? (input.paidOn ?? null) : null,
        netAmount: input.netAmount,
        vatAmount: input.vatAmount,
        grossAmount: input.netAmount + input.vatAmount,
        description: input.description,
        ...authoredBy(userId),
      })
      .returning({ id: invoices.id });
    try {
      const results = await db.batch(asBatch([...counterparty.statements, insert]));
      const [created] = results.at(-1) as { id: number }[];
      return c.json({ id: created!.id }, 201);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new HTTPException(409, { message: "Invoice number already exists for this counterparty" });
      }
      throw error;
    }
  })
  .post(
    "/:id/pay",
    zValidator("param", idParam),
    zValidator("json", z.object({ paidOn: isoDate })),
    async (c) => {
      const { id } = c.req.valid("param");
      const updated = await createDb(c.env.DB)
        .update(invoices)
        .set({ status: "paid", paidOn: c.req.valid("json").paidOn, ...authoredBy(c.get("userId")) })
        .where(and(eq(invoices.id, id), eq(invoices.status, "issued"), isNull(invoices.deletedAt)))
        .returning({ id: invoices.id });
      if (updated.length === 0)
        throw new HTTPException(409, { message: "Only an issued invoice can be paid" });
      return c.json({ id });
    },
  );

/** Invoice rows still to receive: due in the month (or before), not paid. Used by the dashboard. */
export const unpaidInvoicesUntil = (db: ReturnType<typeof createDb>, lastDay: string) =>
  db
    .select(invoiceColumns)
    .from(invoices)
    .innerJoin(counterparties, eq(counterparties.id, invoices.counterpartyId))
    .where(and(isNull(invoices.deletedAt), eq(invoices.status, "issued"), lte(invoices.dueDate, lastDay)))
    .orderBy(asc(invoices.dueDate));

/** Invoices paid within the month. */
export const paidInvoicesBetween = (db: ReturnType<typeof createDb>, first: string, last: string) =>
  db
    .select({ grossAmount: invoices.grossAmount })
    .from(invoices)
    .where(
      and(
        isNull(invoices.deletedAt),
        eq(invoices.status, "paid"),
        gte(invoices.paidOn, first),
        lte(invoices.paidOn, last),
      ),
    );
