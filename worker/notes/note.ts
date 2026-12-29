import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type { createDb } from "../db/client.ts";
import { auditLog, notes, users } from "../db/schema.ts";

type Db = ReturnType<typeof createDb>;

export type NoteTarget = { invoiceId: number } | { liabilityId: number } | { expenseId: number };

export const noteTargetColumn = (target: NoteTarget) =>
  "invoiceId" in target
    ? { column: notes.invoiceId, id: target.invoiceId }
    : "liabilityId" in target
      ? { column: notes.liabilityId, id: target.liabilityId }
      : { column: notes.expenseId, id: target.expenseId };

const authorName = sql<string>`coalesce(${users.name}, ${users.email})`;

/** The one note of a record, with its last author and how many earlier versions it has. */
export const noteFor = async (db: Db, target: NoteTarget) => {
  const { column, id } = noteTargetColumn(target);
  const note = await db
    .select({ id: notes.id, body: notes.body, updatedAt: notes.updatedAt, updatedBy: authorName })
    .from(notes)
    .innerJoin(users, eq(users.id, notes.updatedBy))
    .where(and(eq(column, id), isNull(notes.deletedAt)))
    .get();
  if (!note) return null;
  const versions = await db
    .select({ count: sql<number>`count(*)` })
    .from(auditLog)
    .where(and(eq(auditLog.tableName, "notes"), eq(auditLog.recordId, note.id)))
    .get();
  return { ...note, earlierVersions: Math.max((versions?.count ?? 1) - 1, 0) };
};

/** Every saved version of a note, newest first, from the audit log. */
export const noteHistory = async (db: Db, noteId: number) => {
  const rows = await db
    .select({
      id: auditLog.id,
      occurredAt: auditLog.occurredAt,
      author: sql<string | null>`coalesce(${users.name}, ${users.email})`,
      newData: auditLog.newData,
    })
    .from(auditLog)
    .leftJoin(users, eq(users.id, auditLog.userId))
    .where(and(eq(auditLog.tableName, "notes"), eq(auditLog.recordId, noteId)))
    .orderBy(desc(auditLog.id));
  return rows.map(({ newData, ...row }) => ({
    ...row,
    body: (newData as { body?: string } | null)?.body ?? "",
  }));
};
