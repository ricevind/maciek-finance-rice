import { getTableConfig, type SQLiteTable } from "drizzle-orm/sqlite-core";
import { auditedTables } from "./schema.ts";

const rowJson = (table: SQLiteTable, row: "NEW" | "OLD") =>
  `json_object(${getTableConfig(table)
    .columns.map((column) => `'${column.name}', ${row}."${column.name}"`)
    .join(", ")})`;

/**
 * Triggers for one audited table:
 * - insert and update copy the whole row into audit_log, authored by `updated_by`;
 *   setting `deleted_at` is logged as `delete`;
 * - an update that leaves `updated_at` unchanged aborts, so every write names its author;
 * - a hard delete aborts (soft delete only).
 */
export const tableAuditTriggers = (table: SQLiteTable): string[] => {
  const name = getTableConfig(table).name;
  return [
    `CREATE TRIGGER "${name}_audit_insert" AFTER INSERT ON "${name}" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "new_data")
  VALUES (NEW."updated_by", '${name}', NEW."id", 'insert', ${rowJson(table, "NEW")});
END`,
    `CREATE TRIGGER "${name}_require_author" BEFORE UPDATE ON "${name}" WHEN NEW."updated_at" IS OLD."updated_at" BEGIN
  SELECT RAISE(ABORT, '${name}: set updated_at and updated_by on every update');
END`,
    `CREATE TRIGGER "${name}_audit_update" AFTER UPDATE ON "${name}" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "old_data", "new_data")
  VALUES (NEW."updated_by", '${name}', NEW."id",
    CASE WHEN OLD."deleted_at" IS NULL AND NEW."deleted_at" IS NOT NULL THEN 'delete' ELSE 'update' END,
    ${rowJson(table, "OLD")}, ${rowJson(table, "NEW")});
END`,
    `CREATE TRIGGER "${name}_no_hard_delete" BEFORE DELETE ON "${name}" BEGIN
  SELECT RAISE(ABORT, '${name}: hard delete is not allowed, set deleted_at');
END`,
  ];
};

const auditLogTriggers = [
  `CREATE TRIGGER "audit_log_no_update" BEFORE UPDATE ON "audit_log" BEGIN
  SELECT RAISE(ABORT, 'audit_log is append-only');
END`,
  `CREATE TRIGGER "audit_log_no_delete" BEFORE DELETE ON "audit_log" BEGIN
  SELECT RAISE(ABORT, 'audit_log is append-only');
END`,
];

/** Every audit trigger the schema needs, in migration order. */
export const auditTriggers = (): string[] => [
  ...auditLogTriggers,
  ...auditedTables.flatMap(tableAuditTriggers),
];

const triggerName = (statement: string) => /CREATE TRIGGER "([^"]+)"/.exec(statement)?.[1];

/**
 * SQL for a custom migration that (re)creates every audit trigger.
 * Regenerate it after any change to an audited table's columns.
 */
export const auditTriggersMigration = (): string =>
  auditTriggers()
    .flatMap((statement) => [`DROP TRIGGER IF EXISTS "${triggerName(statement)}";`, `${statement};`])
    .join("\n--> statement-breakpoint\n");
