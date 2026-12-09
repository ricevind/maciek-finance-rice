import { zValidator } from "@hono/zod-validator";
import { and, eq, isNull } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import type { CurrentUserEnv } from "../auth/current-user.ts";
import { authoredBy } from "../db/audit.ts";
import { createDb } from "../db/client.ts";
import { liabilities, liabilityInstallments, liabilityPayments } from "../db/schema.ts";
import { today } from "../finance/dates.ts";
import { asBatch, resolveCounterparty, type Statement } from "../finance/refs.ts";
import {
  counterpartyRef,
  idParam,
  isoDate,
  minorUnits,
  name,
  optionalText,
  positiveMinorUnits,
} from "../finance/validation.ts";
import { noteFor } from "../notes/note.ts";
import { loadLiabilities, loadLiability } from "./load.ts";
import { diffSchedule, LockedInstallmentError } from "./schedule.ts";

const createLiabilityBody = z.object({
  kind: z.enum(["loan", "installment_purchase", "leasing", "other"]),
  counterparty: counterpartyRef,
  name,
  principalAmount: positiveMinorUnits,
  totalToRepay: positiveMinorUnits.nullish(),
  interestRateBp: z.number().int().min(0).max(100_00).nullish(),
  startDate: isoDate,
  endDate: isoDate.nullish(),
  description: optionalText(2000),
});

const scheduleRow = z.object({
  id: z.number().int().positive().optional(),
  dueDate: isoDate,
  amount: positiveMinorUnits,
  bufferAmount: minorUnits,
  principalAmount: minorUnits.nullish(),
  interestAmount: minorUnits.nullish(),
});
const scheduleBody = z.object({ installments: z.array(scheduleRow).max(600) });

const createPaymentBody = z.object({
  paidOn: isoDate,
  amount: positiveMinorUnits,
  status: z.enum(["planned", "confirmed"]),
  installmentId: z.number().int().positive().nullish(),
  note: optionalText(500),
});

const paymentParam = idParam.extend({ paymentId: z.coerce.number().int().positive() });

/** Seq numbers parked above any real schedule while rows are renumbered. */
const SEQ_PARKING_OFFSET = 100_000;

export const liabilityRoutes = new Hono<CurrentUserEnv>()
  .get("/", async (c) => {
    const rows = await loadLiabilities(createDb(c.env.DB), today());
    return c.json(
      rows.map(({ installments: _installments, payments: _payments, ...liability }) => liability),
    );
  })
  .get("/:id", zValidator("param", idParam), async (c) => {
    const { id } = c.req.valid("param");
    const db = createDb(c.env.DB);
    const liability = await loadLiability(db, today(), id);
    if (!liability) throw new HTTPException(404, { message: "Liability not found" });
    return c.json({ ...liability, note: await noteFor(db, { liabilityId: id }) });
  })
  .post("/", zValidator("json", createLiabilityBody), async (c) => {
    const input = c.req.valid("json");
    const userId = c.get("userId");
    const db = createDb(c.env.DB);
    const counterparty = resolveCounterparty(db, input.counterparty, userId);
    const insert = db
      .insert(liabilities)
      .values({
        kind: input.kind,
        counterpartyId: counterparty.id,
        name: input.name,
        principalAmount: input.principalAmount,
        totalToRepay: input.totalToRepay ?? null,
        interestRateBp: input.interestRateBp ?? null,
        startDate: input.startDate,
        endDate: input.endDate ?? null,
        description: input.description,
        ...authoredBy(userId),
      })
      .returning({ id: liabilities.id });
    const results = await db.batch(asBatch([...counterparty.statements, insert]));
    const [created] = results.at(-1) as { id: number }[];
    return c.json({ id: created!.id }, 201);
  })
  /** Saves the whole schedule: new rows are added, missing ones removed, changed ones updated. */
  .put("/:id/schedule", zValidator("param", idParam), zValidator("json", scheduleBody), async (c) => {
    const { id } = c.req.valid("param");
    const userId = c.get("userId");
    const db = createDb(c.env.DB);
    const liability = await loadLiability(db, today(), id);
    if (!liability) throw new HTTPException(404, { message: "Liability not found" });

    let diff;
    try {
      diff = diffSchedule(liability.installments, c.req.valid("json").installments);
    } catch (error) {
      if (error instanceof LockedInstallmentError) throw new HTTPException(409, { message: error.message });
      throw error;
    }

    // Two timestamps: a row parked in the first step is updated again in the second,
    // and the audit trigger rejects an update that keeps `updated_at`.
    const first = new Date();
    const second = new Date(first.getTime() + 1);
    const at = (moment: Date) => ({ updatedBy: userId, updatedAt: moment });
    const byId = (installmentId: number) =>
      and(eq(liabilityInstallments.id, installmentId), eq(liabilityInstallments.liabilityId, id));

    const statements: Statement[] = [
      ...diff.deletes.map((installmentId) =>
        db
          .update(liabilityInstallments)
          .set({ ...at(first), deletedAt: first })
          .where(byId(installmentId)),
      ),
      ...diff.updates
        .filter((update) => update.seqChanged)
        .map((update) =>
          db
            .update(liabilityInstallments)
            .set({ seqNo: SEQ_PARKING_OFFSET + update.seqNo, ...at(first) })
            .where(byId(update.id)),
        ),
      ...diff.updates.map((update) =>
        db
          .update(liabilityInstallments)
          .set({ ...update.values, ...at(second) })
          .where(byId(update.id)),
      ),
      ...diff.inserts.map((values) =>
        db.insert(liabilityInstallments).values({ ...values, liabilityId: id, ...at(second) }),
      ),
    ];
    if (statements.length > 0) await db.batch(asBatch(statements));
    return c.json({
      deleted: diff.deletes.length,
      updated: diff.updates.length,
      inserted: diff.inserts.length,
    });
  })
  .post("/:id/payments", zValidator("param", idParam), zValidator("json", createPaymentBody), async (c) => {
    const { id } = c.req.valid("param");
    const input = c.req.valid("json");
    const userId = c.get("userId");
    const db = createDb(c.env.DB);
    const liability = await db
      .select({ id: liabilities.id })
      .from(liabilities)
      .where(and(eq(liabilities.id, id), isNull(liabilities.deletedAt)))
      .get();
    if (!liability) throw new HTTPException(404, { message: "Liability not found" });
    const confirmed = input.status === "confirmed";
    const [created] = await db
      .insert(liabilityPayments)
      .values({
        liabilityId: id,
        installmentId: input.installmentId ?? null,
        status: input.status,
        paidOn: input.paidOn,
        amount: input.amount,
        confirmedAt: confirmed ? new Date() : null,
        confirmedBy: confirmed ? userId : null,
        note: input.note,
        ...authoredBy(userId),
      })
      .returning({ id: liabilityPayments.id });
    return c.json({ id: created!.id }, 201);
  })
  .post("/:id/payments/:paymentId/confirm", zValidator("param", paymentParam), async (c) => {
    const { id, paymentId } = c.req.valid("param");
    const userId = c.get("userId");
    const updated = await createDb(c.env.DB)
      .update(liabilityPayments)
      .set({ status: "confirmed", confirmedAt: new Date(), confirmedBy: userId, ...authoredBy(userId) })
      .where(
        and(
          eq(liabilityPayments.id, paymentId),
          eq(liabilityPayments.liabilityId, id),
          eq(liabilityPayments.status, "planned"),
          isNull(liabilityPayments.deletedAt),
        ),
      )
      .returning({ id: liabilityPayments.id });
    if (updated.length === 0)
      throw new HTTPException(409, { message: "Only a planned payment can be confirmed" });
    return c.json({ id: paymentId });
  })
  .post("/:id/payments/:paymentId/cancel", zValidator("param", paymentParam), async (c) => {
    const { id, paymentId } = c.req.valid("param");
    const updated = await createDb(c.env.DB)
      .update(liabilityPayments)
      .set({ status: "cancelled", ...authoredBy(c.get("userId")) })
      .where(
        and(
          eq(liabilityPayments.id, paymentId),
          eq(liabilityPayments.liabilityId, id),
          eq(liabilityPayments.status, "planned"),
          isNull(liabilityPayments.deletedAt),
        ),
      )
      .returning({ id: liabilityPayments.id });
    if (updated.length === 0)
      throw new HTTPException(409, { message: "Only a planned payment can be cancelled" });
    return c.json({ id: paymentId });
  });
