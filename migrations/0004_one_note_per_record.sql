-- Audit triggers on notes name every column; drop them before dropping columns. 0006 recreates them.
DROP TRIGGER IF EXISTS "notes_audit_insert";--> statement-breakpoint
DROP TRIGGER IF EXISTS "notes_require_author";--> statement-breakpoint
DROP TRIGGER IF EXISTS "notes_audit_update";--> statement-breakpoint
DROP TRIGGER IF EXISTS "notes_no_hard_delete";--> statement-breakpoint
DROP INDEX `notes_invoice_idx`;--> statement-breakpoint
DROP INDEX `notes_liability_idx`;--> statement-breakpoint
DROP INDEX `notes_expense_idx`;--> statement-breakpoint
CREATE UNIQUE INDEX `notes_invoice_unique` ON `notes` (`invoice_id`) WHERE "notes"."deleted_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX `notes_liability_unique` ON `notes` (`liability_id`) WHERE "notes"."deleted_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX `notes_expense_unique` ON `notes` (`expense_id`) WHERE "notes"."deleted_at" is null;--> statement-breakpoint
ALTER TABLE `notes` DROP COLUMN `kind`;--> statement-breakpoint
ALTER TABLE `notes` DROP COLUMN `occurred_on`;--> statement-breakpoint
CREATE UNIQUE INDEX `expense_categories_name_unique` ON `expense_categories` (lower("name"));