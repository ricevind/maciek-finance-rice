import { zValidator } from "@hono/zod-validator";
import { and, eq, isNull, sql } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import type { CurrentUserEnv } from "../auth/current-user.ts";
import { authoredBy } from "../db/audit.ts";
import { createDb } from "../db/client.ts";
import {
  liabilities,
  liabilityBufferWithdrawals,
  liabilityInstallments,
  liabilityPayments,
} from "../db/schema.ts";
import { today } from "../finance/dates.ts";
import { bufferBalance } from "../finance/liability-balance.ts";
import { splitSchedule } from "../finance/split-schedule.ts";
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
  amount: positiveMinorUnits,
  installmentCount: z.number().int().min(1).max(600),
  firstDueDate: isoDate,
  bufferAmount: minorUnits.default(0),
  description: optionalText(2000),
});

const scheduleRow = z.object({
  id: z.number().int().positive().optional(),
  dueDate: isoDate,
  amount: positiveMinorUnits,
  bufferAmount: minorUnits,
});
const scheduleBody = z.object({ installments: z.array(scheduleRow).max(600) });

const createPaymentBody = z.object({
  paidOn: isoDate,
  amount: positiveMinorUnits,
  bufferAmount: minorUnits.default(0),
  status: z.enum(["planned", "confirmed"]),
  installmentId: z.number().int().positive().nullish(),
  note: optionalText(500),
});

const paymentParam = idParam.extend({ paymentId: z.coerce.number().int().positive() });
const confirmPaymentBody = z.object({ bufferAmount: minorUnits.optional() });

const createWithdrawalBody = z.object({
  withdrawnOn: isoDate,
  amount: positiveMinorUnits,
  note: optionalText(500),
});
const withdrawalParam = idParam.extend({ withdrawalId: z.coerce.number().int().positive() });

/** D1 binds at most 100 parameters per statement; an installment row binds 6. */
const INSTALLMENTS_PER_INSERT = 15;

const chunk = <T>(items: T[], size: number) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, index * size + size),
  );

/** Seq numbers parked above any real schedule while rows are renumbered. */
const SEQ_PARKING_OFFSET = 100_000;

export const liabilityRoutes = new Hono<CurrentUserEnv>()
  .get("/", async (c) => {
    const rows = await loadLiabilities(createDb(c.env.DB), today());
    return c.json(
      rows.map(
        ({ installments: _installments, payments: _payments, withdrawals: _withdrawals, ...liability }) =>
          liability,
      ),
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
    const schedule = splitSchedule({
      amount: input.amount,
      count: input.installmentCount,
      firstDueDate: input.firstDueDate,
      bufferAmount: input.bufferAmount,
    });
    const insert = db.insert(liabilities).values({
      kind: input.kind,
      counterpartyId: counterparty.id,
      name: input.name,
      principalAmount: input.amount,
      startDate: input.firstDueDate,
      description: input.description,
      ...authoredBy(userId),
    });
    // The batch runs as one transaction, so the newest liability is the one just inserted.
    const liabilityId = sql`(select max(${liabilities.id}) from ${liabilities})`;
    const installments = chunk(schedule, INSTALLMENTS_PER_INSERT).map((rows) =>
      db
        .insert(liabilityInstallments)
        .values(rows.map((row) => ({ ...row, liabilityId, ...authoredBy(userId) }))),
    );
    const created = db
      .select({ id: liabilities.id })
      .from(liabilities)
      .where(eq(liabilities.id, liabilityId));
    const results = await db.batch(asBatch([...counterparty.statements, insert, ...installments, created]));
    const [row] = results.at(-1) as { id: number }[];
    return c.json({ id: row!.id }, 201);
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
        bufferAmount: input.bufferAmount,
        confirmedAt: confirmed ? new Date() : null,
        confirmedBy: confirmed ? userId : null,
        note: input.note,
        ...authoredBy(userId),
      })
      .returning({ id: liabilityPayments.id });
    return c.json({ id: created!.id }, 201);
  })
  .post(
    "/:id/payments/:paymentId/confirm",
    zValidator("param", paymentParam),
    zValidator("json", confirmPaymentBody),
    async (c) => {
      const { id, paymentId } = c.req.valid("param");
      const { bufferAmount } = c.req.valid("json");
      const userId = c.get("userId");
      const updated = await createDb(c.env.DB)
        .update(liabilityPayments)
        .set({
          status: "confirmed",
          confirmedAt: new Date(),
          confirmedBy: userId,
          ...(bufferAmount === undefined ? {} : { bufferAmount }),
          ...authoredBy(userId),
        })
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
    },
  )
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
  })
  .post(
    "/:id/buffer-withdrawals",
    zValidator("param", idParam),
    zValidator("json", createWithdrawalBody),
    async (c) => {
      const { id } = c.req.valid("param");
      const input = c.req.valid("json");
      const userId = c.get("userId");
      const db = createDb(c.env.DB);
      const liability = await loadLiability(db, today(), id);
      if (!liability) throw new HTTPException(404, { message: "Liability not found" });
      const available = bufferBalance(liability.payments, liability.withdrawals);
      if (input.amount > available)
        throw new HTTPException(409, { message: "A withdrawal cannot be larger than the buffer" });
      const [created] = await db
        .insert(liabilityBufferWithdrawals)
        .values({
          liabilityId: id,
          withdrawnOn: input.withdrawnOn,
          amount: input.amount,
          note: input.note,
          ...authoredBy(userId),
        })
        .returning({ id: liabilityBufferWithdrawals.id });
      return c.json({ id: created!.id }, 201);
    },
  )
  .post("/:id/buffer-withdrawals/:withdrawalId/cancel", zValidator("param", withdrawalParam), async (c) => {
    const { id, withdrawalId } = c.req.valid("param");
    const updated = await createDb(c.env.DB)
      .update(liabilityBufferWithdrawals)
      .set({ status: "cancelled", ...authoredBy(c.get("userId")) })
      .where(
        and(
          eq(liabilityBufferWithdrawals.id, withdrawalId),
          eq(liabilityBufferWithdrawals.liabilityId, id),
          eq(liabilityBufferWithdrawals.status, "done"),
          isNull(liabilityBufferWithdrawals.deletedAt),
        ),
      )
      .returning({ id: liabilityBufferWithdrawals.id });
    if (updated.length === 0)
      throw new HTTPException(409, { message: "Only a done withdrawal can be cancelled" });
    return c.json({ id: withdrawalId });
  });
