CREATE TABLE `audit_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`occurred_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`user_id` integer,
	`table_name` text NOT NULL,
	`record_id` integer NOT NULL,
	`action` text NOT NULL,
	`old_data` text,
	`new_data` text
);
--> statement-breakpoint
CREATE INDEX `audit_log_record_idx` ON `audit_log` (`table_name`,`record_id`);--> statement-breakpoint
CREATE INDEX `audit_log_user_idx` ON `audit_log` (`user_id`);--> statement-breakpoint
CREATE TABLE `counterparties` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`tax_id` text,
	`email` text,
	`bank_account` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_by` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `counterparties_kind_name_idx` ON `counterparties` (`kind`,`name`);--> statement-breakpoint
CREATE TABLE `document_links` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`document_id` integer NOT NULL,
	`invoice_id` integer,
	`liability_id` integer,
	`expense_id` integer,
	`note_id` integer,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_by` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`document_id`) REFERENCES `documents`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`liability_id`) REFERENCES `liabilities`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`expense_id`) REFERENCES `expenses`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`note_id`) REFERENCES `notes`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "document_links_exactly_one_target" CHECK(("document_links"."invoice_id" is not null) + ("document_links"."liability_id" is not null) + ("document_links"."expense_id" is not null) + ("document_links"."note_id" is not null) = 1)
);
--> statement-breakpoint
CREATE INDEX `document_links_document_idx` ON `document_links` (`document_id`);--> statement-breakpoint
CREATE TABLE `documents` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`bucket` text NOT NULL,
	`object_key` text NOT NULL,
	`original_filename` text NOT NULL,
	`mime_type` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`sha256` text NOT NULL,
	`origin` text DEFAULT 'upload' NOT NULL,
	`external_ref` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_by` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `documents_sha256_unique` ON `documents` (`sha256`);--> statement-breakpoint
CREATE TABLE `expense_categories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_by` integer,
	`deleted_at` integer,
	FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `expense_categories_code_unique` ON `expense_categories` (`code`);--> statement-breakpoint
CREATE TABLE `expenses` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`category_id` integer NOT NULL,
	`counterparty_id` integer,
	`status` text DEFAULT 'planned' NOT NULL,
	`source` text DEFAULT 'manual' NOT NULL,
	`external_ref` text,
	`title` text NOT NULL,
	`period_month` text,
	`due_date` text,
	`paid_on` text,
	`currency` text DEFAULT 'PLN' NOT NULL,
	`amount` integer NOT NULL,
	`description` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_by` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`category_id`) REFERENCES `expense_categories`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`counterparty_id`) REFERENCES `counterparties`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "expenses_amount_positive" CHECK("expenses"."amount" > 0),
	CONSTRAINT "expenses_paid_on" CHECK(("expenses"."status" = 'paid') = ("expenses"."paid_on" is not null)),
	CONSTRAINT "expenses_period_month_format" CHECK("expenses"."period_month" is null or "expenses"."period_month" glob '[0-9][0-9][0-9][0-9]-[0-1][0-9]')
);
--> statement-breakpoint
CREATE INDEX `expenses_category_period_idx` ON `expenses` (`category_id`,`period_month`);--> statement-breakpoint
CREATE INDEX `expenses_status_due_date_idx` ON `expenses` (`status`,`due_date`);--> statement-breakpoint
CREATE TABLE `invoices` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`counterparty_id` integer NOT NULL,
	`number` text,
	`title` text NOT NULL,
	`status` text DEFAULT 'issued' NOT NULL,
	`source` text DEFAULT 'manual' NOT NULL,
	`external_ref` text,
	`issue_date` text,
	`sale_date` text,
	`due_date` text,
	`expected_date` text,
	`paid_on` text,
	`currency` text DEFAULT 'PLN' NOT NULL,
	`net_amount` integer NOT NULL,
	`vat_amount` integer DEFAULT 0 NOT NULL,
	`gross_amount` integer NOT NULL,
	`description` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_by` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`counterparty_id`) REFERENCES `counterparties`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "invoices_amounts_non_negative" CHECK("invoices"."net_amount" >= 0 and "invoices"."vat_amount" >= 0),
	CONSTRAINT "invoices_gross_amount" CHECK("invoices"."gross_amount" = "invoices"."net_amount" + "invoices"."vat_amount"),
	CONSTRAINT "invoices_number_required" CHECK("invoices"."status" in ('expected', 'cancelled') or "invoices"."number" is not null),
	CONSTRAINT "invoices_dates_required" CHECK("invoices"."status" = 'expected' or ("invoices"."issue_date" is not null and "invoices"."due_date" is not null)),
	CONSTRAINT "invoices_paid_on" CHECK(("invoices"."status" = 'paid') = ("invoices"."paid_on" is not null))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invoices_counterparty_number_unique` ON `invoices` (`counterparty_id`,`number`) WHERE "invoices"."number" is not null and "invoices"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX `invoices_status_due_date_idx` ON `invoices` (`status`,`due_date`);--> statement-breakpoint
CREATE TABLE `liabilities` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kind` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`counterparty_id` integer NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'manual' NOT NULL,
	`currency` text DEFAULT 'PLN' NOT NULL,
	`principal_amount` integer NOT NULL,
	`total_to_repay` integer,
	`interest_rate_bp` integer,
	`start_date` text NOT NULL,
	`end_date` text,
	`description` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_by` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`counterparty_id`) REFERENCES `counterparties`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "liabilities_principal_positive" CHECK("liabilities"."principal_amount" > 0)
);
--> statement-breakpoint
CREATE INDEX `liabilities_status_idx` ON `liabilities` (`status`);--> statement-breakpoint
CREATE TABLE `liability_installments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`liability_id` integer NOT NULL,
	`seq_no` integer NOT NULL,
	`due_date` text NOT NULL,
	`amount` integer NOT NULL,
	`buffer_amount` integer DEFAULT 0 NOT NULL,
	`principal_amount` integer,
	`interest_amount` integer,
	`note` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_by` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`liability_id`) REFERENCES `liabilities`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "liability_installments_seq_positive" CHECK("liability_installments"."seq_no" > 0),
	CONSTRAINT "liability_installments_amount_positive" CHECK("liability_installments"."amount" > 0),
	CONSTRAINT "liability_installments_buffer_non_negative" CHECK("liability_installments"."buffer_amount" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `liability_installments_seq_unique` ON `liability_installments` (`liability_id`,`seq_no`) WHERE "liability_installments"."deleted_at" is null;--> statement-breakpoint
CREATE TABLE `liability_payments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`liability_id` integer NOT NULL,
	`installment_id` integer,
	`status` text DEFAULT 'planned' NOT NULL,
	`paid_on` text NOT NULL,
	`amount` integer NOT NULL,
	`confirmed_at` integer,
	`confirmed_by` integer,
	`note` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_by` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`liability_id`) REFERENCES `liabilities`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`installment_id`) REFERENCES `liability_installments`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`confirmed_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "liability_payments_amount_positive" CHECK("liability_payments"."amount" > 0),
	CONSTRAINT "liability_payments_confirmed" CHECK(("liability_payments"."status" = 'confirmed') = ("liability_payments"."confirmed_at" is not null and "liability_payments"."confirmed_by" is not null))
);
--> statement-breakpoint
CREATE INDEX `liability_payments_liability_paid_on_idx` ON `liability_payments` (`liability_id`,`paid_on`);--> statement-breakpoint
CREATE TABLE `notes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`invoice_id` integer,
	`liability_id` integer,
	`expense_id` integer,
	`kind` text DEFAULT 'info' NOT NULL,
	`body` text NOT NULL,
	`occurred_on` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_by` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`liability_id`) REFERENCES `liabilities`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`expense_id`) REFERENCES `expenses`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "notes_exactly_one_parent" CHECK(("notes"."invoice_id" is not null) + ("notes"."liability_id" is not null) + ("notes"."expense_id" is not null) = 1)
);
--> statement-breakpoint
CREATE INDEX `notes_invoice_idx` ON `notes` (`invoice_id`);--> statement-breakpoint
CREATE INDEX `notes_liability_idx` ON `notes` (`liability_id`);--> statement-breakpoint
CREATE INDEX `notes_expense_idx` ON `notes` (`expense_id`);