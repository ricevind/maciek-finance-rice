CREATE TABLE `liability_buffer_withdrawals` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`liability_id` integer NOT NULL,
	`status` text DEFAULT 'done' NOT NULL,
	`withdrawn_on` text NOT NULL,
	`amount` integer NOT NULL,
	`note` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_by` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`liability_id`) REFERENCES `liabilities`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "liability_buffer_withdrawals_amount_positive" CHECK("liability_buffer_withdrawals"."amount" > 0)
);
--> statement-breakpoint
CREATE INDEX `liability_buffer_withdrawals_liability_idx` ON `liability_buffer_withdrawals` (`liability_id`,`withdrawn_on`);--> statement-breakpoint
-- Triggers name the dropped columns, so SQLite refuses DROP COLUMN while they exist.
-- 0008 recreates every audit trigger for the new columns.
DROP TRIGGER IF EXISTS "liabilities_audit_insert";--> statement-breakpoint
DROP TRIGGER IF EXISTS "liabilities_require_author";--> statement-breakpoint
DROP TRIGGER IF EXISTS "liabilities_audit_update";--> statement-breakpoint
DROP TRIGGER IF EXISTS "liabilities_no_hard_delete";--> statement-breakpoint
DROP TRIGGER IF EXISTS "liability_installments_audit_insert";--> statement-breakpoint
DROP TRIGGER IF EXISTS "liability_installments_require_author";--> statement-breakpoint
DROP TRIGGER IF EXISTS "liability_installments_audit_update";--> statement-breakpoint
DROP TRIGGER IF EXISTS "liability_installments_no_hard_delete";--> statement-breakpoint
ALTER TABLE `liability_payments` ADD `buffer_amount` integer DEFAULT 0 NOT NULL CONSTRAINT "liability_payments_buffer_non_negative" CHECK("buffer_amount" >= 0);--> statement-breakpoint
ALTER TABLE `liabilities` DROP COLUMN `total_to_repay`;--> statement-breakpoint
ALTER TABLE `liabilities` DROP COLUMN `interest_rate_bp`;--> statement-breakpoint
ALTER TABLE `liability_installments` DROP COLUMN `principal_amount`;--> statement-breakpoint
ALTER TABLE `liability_installments` DROP COLUMN `interest_amount`;