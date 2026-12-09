DROP TRIGGER IF EXISTS "audit_log_no_update";
--> statement-breakpoint
CREATE TRIGGER "audit_log_no_update" BEFORE UPDATE ON "audit_log" BEGIN
  SELECT RAISE(ABORT, 'audit_log is append-only');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "audit_log_no_delete";
--> statement-breakpoint
CREATE TRIGGER "audit_log_no_delete" BEFORE DELETE ON "audit_log" BEGIN
  SELECT RAISE(ABORT, 'audit_log is append-only');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "counterparties_audit_insert";
--> statement-breakpoint
CREATE TRIGGER "counterparties_audit_insert" AFTER INSERT ON "counterparties" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "new_data")
  VALUES (NEW."updated_by", 'counterparties', NEW."id", 'insert', json_object('id', NEW."id", 'kind', NEW."kind", 'name', NEW."name", 'tax_id', NEW."tax_id", 'email', NEW."email", 'bank_account', NEW."bank_account", 'created_at', NEW."created_at", 'updated_at', NEW."updated_at", 'updated_by', NEW."updated_by", 'deleted_at', NEW."deleted_at"));
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "counterparties_require_author";
--> statement-breakpoint
CREATE TRIGGER "counterparties_require_author" BEFORE UPDATE ON "counterparties" WHEN NEW."updated_at" IS OLD."updated_at" BEGIN
  SELECT RAISE(ABORT, 'counterparties: set updated_at and updated_by on every update');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "counterparties_audit_update";
--> statement-breakpoint
CREATE TRIGGER "counterparties_audit_update" AFTER UPDATE ON "counterparties" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "old_data", "new_data")
  VALUES (NEW."updated_by", 'counterparties', NEW."id",
    CASE WHEN OLD."deleted_at" IS NULL AND NEW."deleted_at" IS NOT NULL THEN 'delete' ELSE 'update' END,
    json_object('id', OLD."id", 'kind', OLD."kind", 'name', OLD."name", 'tax_id', OLD."tax_id", 'email', OLD."email", 'bank_account', OLD."bank_account", 'created_at', OLD."created_at", 'updated_at', OLD."updated_at", 'updated_by', OLD."updated_by", 'deleted_at', OLD."deleted_at"), json_object('id', NEW."id", 'kind', NEW."kind", 'name', NEW."name", 'tax_id', NEW."tax_id", 'email', NEW."email", 'bank_account', NEW."bank_account", 'created_at', NEW."created_at", 'updated_at', NEW."updated_at", 'updated_by', NEW."updated_by", 'deleted_at', NEW."deleted_at"));
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "counterparties_no_hard_delete";
--> statement-breakpoint
CREATE TRIGGER "counterparties_no_hard_delete" BEFORE DELETE ON "counterparties" BEGIN
  SELECT RAISE(ABORT, 'counterparties: hard delete is not allowed, set deleted_at');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "invoices_audit_insert";
--> statement-breakpoint
CREATE TRIGGER "invoices_audit_insert" AFTER INSERT ON "invoices" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "new_data")
  VALUES (NEW."updated_by", 'invoices', NEW."id", 'insert', json_object('id', NEW."id", 'counterparty_id', NEW."counterparty_id", 'number', NEW."number", 'title', NEW."title", 'status', NEW."status", 'source', NEW."source", 'external_ref', NEW."external_ref", 'issue_date', NEW."issue_date", 'sale_date', NEW."sale_date", 'due_date', NEW."due_date", 'expected_date', NEW."expected_date", 'paid_on', NEW."paid_on", 'currency', NEW."currency", 'net_amount', NEW."net_amount", 'vat_amount', NEW."vat_amount", 'gross_amount', NEW."gross_amount", 'description', NEW."description", 'created_at', NEW."created_at", 'updated_at', NEW."updated_at", 'updated_by', NEW."updated_by", 'deleted_at', NEW."deleted_at"));
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "invoices_require_author";
--> statement-breakpoint
CREATE TRIGGER "invoices_require_author" BEFORE UPDATE ON "invoices" WHEN NEW."updated_at" IS OLD."updated_at" BEGIN
  SELECT RAISE(ABORT, 'invoices: set updated_at and updated_by on every update');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "invoices_audit_update";
--> statement-breakpoint
CREATE TRIGGER "invoices_audit_update" AFTER UPDATE ON "invoices" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "old_data", "new_data")
  VALUES (NEW."updated_by", 'invoices', NEW."id",
    CASE WHEN OLD."deleted_at" IS NULL AND NEW."deleted_at" IS NOT NULL THEN 'delete' ELSE 'update' END,
    json_object('id', OLD."id", 'counterparty_id', OLD."counterparty_id", 'number', OLD."number", 'title', OLD."title", 'status', OLD."status", 'source', OLD."source", 'external_ref', OLD."external_ref", 'issue_date', OLD."issue_date", 'sale_date', OLD."sale_date", 'due_date', OLD."due_date", 'expected_date', OLD."expected_date", 'paid_on', OLD."paid_on", 'currency', OLD."currency", 'net_amount', OLD."net_amount", 'vat_amount', OLD."vat_amount", 'gross_amount', OLD."gross_amount", 'description', OLD."description", 'created_at', OLD."created_at", 'updated_at', OLD."updated_at", 'updated_by', OLD."updated_by", 'deleted_at', OLD."deleted_at"), json_object('id', NEW."id", 'counterparty_id', NEW."counterparty_id", 'number', NEW."number", 'title', NEW."title", 'status', NEW."status", 'source', NEW."source", 'external_ref', NEW."external_ref", 'issue_date', NEW."issue_date", 'sale_date', NEW."sale_date", 'due_date', NEW."due_date", 'expected_date', NEW."expected_date", 'paid_on', NEW."paid_on", 'currency', NEW."currency", 'net_amount', NEW."net_amount", 'vat_amount', NEW."vat_amount", 'gross_amount', NEW."gross_amount", 'description', NEW."description", 'created_at', NEW."created_at", 'updated_at', NEW."updated_at", 'updated_by', NEW."updated_by", 'deleted_at', NEW."deleted_at"));
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "invoices_no_hard_delete";
--> statement-breakpoint
CREATE TRIGGER "invoices_no_hard_delete" BEFORE DELETE ON "invoices" BEGIN
  SELECT RAISE(ABORT, 'invoices: hard delete is not allowed, set deleted_at');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "liabilities_audit_insert";
--> statement-breakpoint
CREATE TRIGGER "liabilities_audit_insert" AFTER INSERT ON "liabilities" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "new_data")
  VALUES (NEW."updated_by", 'liabilities', NEW."id", 'insert', json_object('id', NEW."id", 'kind', NEW."kind", 'status', NEW."status", 'counterparty_id', NEW."counterparty_id", 'name', NEW."name", 'source', NEW."source", 'currency', NEW."currency", 'principal_amount', NEW."principal_amount", 'start_date', NEW."start_date", 'end_date', NEW."end_date", 'description', NEW."description", 'created_at', NEW."created_at", 'updated_at', NEW."updated_at", 'updated_by', NEW."updated_by", 'deleted_at', NEW."deleted_at"));
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "liabilities_require_author";
--> statement-breakpoint
CREATE TRIGGER "liabilities_require_author" BEFORE UPDATE ON "liabilities" WHEN NEW."updated_at" IS OLD."updated_at" BEGIN
  SELECT RAISE(ABORT, 'liabilities: set updated_at and updated_by on every update');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "liabilities_audit_update";
--> statement-breakpoint
CREATE TRIGGER "liabilities_audit_update" AFTER UPDATE ON "liabilities" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "old_data", "new_data")
  VALUES (NEW."updated_by", 'liabilities', NEW."id",
    CASE WHEN OLD."deleted_at" IS NULL AND NEW."deleted_at" IS NOT NULL THEN 'delete' ELSE 'update' END,
    json_object('id', OLD."id", 'kind', OLD."kind", 'status', OLD."status", 'counterparty_id', OLD."counterparty_id", 'name', OLD."name", 'source', OLD."source", 'currency', OLD."currency", 'principal_amount', OLD."principal_amount", 'start_date', OLD."start_date", 'end_date', OLD."end_date", 'description', OLD."description", 'created_at', OLD."created_at", 'updated_at', OLD."updated_at", 'updated_by', OLD."updated_by", 'deleted_at', OLD."deleted_at"), json_object('id', NEW."id", 'kind', NEW."kind", 'status', NEW."status", 'counterparty_id', NEW."counterparty_id", 'name', NEW."name", 'source', NEW."source", 'currency', NEW."currency", 'principal_amount', NEW."principal_amount", 'start_date', NEW."start_date", 'end_date', NEW."end_date", 'description', NEW."description", 'created_at', NEW."created_at", 'updated_at', NEW."updated_at", 'updated_by', NEW."updated_by", 'deleted_at', NEW."deleted_at"));
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "liabilities_no_hard_delete";
--> statement-breakpoint
CREATE TRIGGER "liabilities_no_hard_delete" BEFORE DELETE ON "liabilities" BEGIN
  SELECT RAISE(ABORT, 'liabilities: hard delete is not allowed, set deleted_at');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "liability_installments_audit_insert";
--> statement-breakpoint
CREATE TRIGGER "liability_installments_audit_insert" AFTER INSERT ON "liability_installments" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "new_data")
  VALUES (NEW."updated_by", 'liability_installments', NEW."id", 'insert', json_object('id', NEW."id", 'liability_id', NEW."liability_id", 'seq_no', NEW."seq_no", 'due_date', NEW."due_date", 'amount', NEW."amount", 'buffer_amount', NEW."buffer_amount", 'note', NEW."note", 'created_at', NEW."created_at", 'updated_at', NEW."updated_at", 'updated_by', NEW."updated_by", 'deleted_at', NEW."deleted_at"));
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "liability_installments_require_author";
--> statement-breakpoint
CREATE TRIGGER "liability_installments_require_author" BEFORE UPDATE ON "liability_installments" WHEN NEW."updated_at" IS OLD."updated_at" BEGIN
  SELECT RAISE(ABORT, 'liability_installments: set updated_at and updated_by on every update');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "liability_installments_audit_update";
--> statement-breakpoint
CREATE TRIGGER "liability_installments_audit_update" AFTER UPDATE ON "liability_installments" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "old_data", "new_data")
  VALUES (NEW."updated_by", 'liability_installments', NEW."id",
    CASE WHEN OLD."deleted_at" IS NULL AND NEW."deleted_at" IS NOT NULL THEN 'delete' ELSE 'update' END,
    json_object('id', OLD."id", 'liability_id', OLD."liability_id", 'seq_no', OLD."seq_no", 'due_date', OLD."due_date", 'amount', OLD."amount", 'buffer_amount', OLD."buffer_amount", 'note', OLD."note", 'created_at', OLD."created_at", 'updated_at', OLD."updated_at", 'updated_by', OLD."updated_by", 'deleted_at', OLD."deleted_at"), json_object('id', NEW."id", 'liability_id', NEW."liability_id", 'seq_no', NEW."seq_no", 'due_date', NEW."due_date", 'amount', NEW."amount", 'buffer_amount', NEW."buffer_amount", 'note', NEW."note", 'created_at', NEW."created_at", 'updated_at', NEW."updated_at", 'updated_by', NEW."updated_by", 'deleted_at', NEW."deleted_at"));
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "liability_installments_no_hard_delete";
--> statement-breakpoint
CREATE TRIGGER "liability_installments_no_hard_delete" BEFORE DELETE ON "liability_installments" BEGIN
  SELECT RAISE(ABORT, 'liability_installments: hard delete is not allowed, set deleted_at');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "liability_payments_audit_insert";
--> statement-breakpoint
CREATE TRIGGER "liability_payments_audit_insert" AFTER INSERT ON "liability_payments" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "new_data")
  VALUES (NEW."updated_by", 'liability_payments', NEW."id", 'insert', json_object('id', NEW."id", 'liability_id', NEW."liability_id", 'installment_id', NEW."installment_id", 'status', NEW."status", 'paid_on', NEW."paid_on", 'amount', NEW."amount", 'buffer_amount', NEW."buffer_amount", 'confirmed_at', NEW."confirmed_at", 'confirmed_by', NEW."confirmed_by", 'note', NEW."note", 'created_at', NEW."created_at", 'updated_at', NEW."updated_at", 'updated_by', NEW."updated_by", 'deleted_at', NEW."deleted_at"));
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "liability_payments_require_author";
--> statement-breakpoint
CREATE TRIGGER "liability_payments_require_author" BEFORE UPDATE ON "liability_payments" WHEN NEW."updated_at" IS OLD."updated_at" BEGIN
  SELECT RAISE(ABORT, 'liability_payments: set updated_at and updated_by on every update');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "liability_payments_audit_update";
--> statement-breakpoint
CREATE TRIGGER "liability_payments_audit_update" AFTER UPDATE ON "liability_payments" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "old_data", "new_data")
  VALUES (NEW."updated_by", 'liability_payments', NEW."id",
    CASE WHEN OLD."deleted_at" IS NULL AND NEW."deleted_at" IS NOT NULL THEN 'delete' ELSE 'update' END,
    json_object('id', OLD."id", 'liability_id', OLD."liability_id", 'installment_id', OLD."installment_id", 'status', OLD."status", 'paid_on', OLD."paid_on", 'amount', OLD."amount", 'buffer_amount', OLD."buffer_amount", 'confirmed_at', OLD."confirmed_at", 'confirmed_by', OLD."confirmed_by", 'note', OLD."note", 'created_at', OLD."created_at", 'updated_at', OLD."updated_at", 'updated_by', OLD."updated_by", 'deleted_at', OLD."deleted_at"), json_object('id', NEW."id", 'liability_id', NEW."liability_id", 'installment_id', NEW."installment_id", 'status', NEW."status", 'paid_on', NEW."paid_on", 'amount', NEW."amount", 'buffer_amount', NEW."buffer_amount", 'confirmed_at', NEW."confirmed_at", 'confirmed_by', NEW."confirmed_by", 'note', NEW."note", 'created_at', NEW."created_at", 'updated_at', NEW."updated_at", 'updated_by', NEW."updated_by", 'deleted_at', NEW."deleted_at"));
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "liability_payments_no_hard_delete";
--> statement-breakpoint
CREATE TRIGGER "liability_payments_no_hard_delete" BEFORE DELETE ON "liability_payments" BEGIN
  SELECT RAISE(ABORT, 'liability_payments: hard delete is not allowed, set deleted_at');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "liability_buffer_withdrawals_audit_insert";
--> statement-breakpoint
CREATE TRIGGER "liability_buffer_withdrawals_audit_insert" AFTER INSERT ON "liability_buffer_withdrawals" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "new_data")
  VALUES (NEW."updated_by", 'liability_buffer_withdrawals', NEW."id", 'insert', json_object('id', NEW."id", 'liability_id', NEW."liability_id", 'status', NEW."status", 'withdrawn_on', NEW."withdrawn_on", 'amount', NEW."amount", 'note', NEW."note", 'created_at', NEW."created_at", 'updated_at', NEW."updated_at", 'updated_by', NEW."updated_by", 'deleted_at', NEW."deleted_at"));
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "liability_buffer_withdrawals_require_author";
--> statement-breakpoint
CREATE TRIGGER "liability_buffer_withdrawals_require_author" BEFORE UPDATE ON "liability_buffer_withdrawals" WHEN NEW."updated_at" IS OLD."updated_at" BEGIN
  SELECT RAISE(ABORT, 'liability_buffer_withdrawals: set updated_at and updated_by on every update');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "liability_buffer_withdrawals_audit_update";
--> statement-breakpoint
CREATE TRIGGER "liability_buffer_withdrawals_audit_update" AFTER UPDATE ON "liability_buffer_withdrawals" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "old_data", "new_data")
  VALUES (NEW."updated_by", 'liability_buffer_withdrawals', NEW."id",
    CASE WHEN OLD."deleted_at" IS NULL AND NEW."deleted_at" IS NOT NULL THEN 'delete' ELSE 'update' END,
    json_object('id', OLD."id", 'liability_id', OLD."liability_id", 'status', OLD."status", 'withdrawn_on', OLD."withdrawn_on", 'amount', OLD."amount", 'note', OLD."note", 'created_at', OLD."created_at", 'updated_at', OLD."updated_at", 'updated_by', OLD."updated_by", 'deleted_at', OLD."deleted_at"), json_object('id', NEW."id", 'liability_id', NEW."liability_id", 'status', NEW."status", 'withdrawn_on', NEW."withdrawn_on", 'amount', NEW."amount", 'note', NEW."note", 'created_at', NEW."created_at", 'updated_at', NEW."updated_at", 'updated_by', NEW."updated_by", 'deleted_at', NEW."deleted_at"));
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "liability_buffer_withdrawals_no_hard_delete";
--> statement-breakpoint
CREATE TRIGGER "liability_buffer_withdrawals_no_hard_delete" BEFORE DELETE ON "liability_buffer_withdrawals" BEGIN
  SELECT RAISE(ABORT, 'liability_buffer_withdrawals: hard delete is not allowed, set deleted_at');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "expense_categories_audit_insert";
--> statement-breakpoint
CREATE TRIGGER "expense_categories_audit_insert" AFTER INSERT ON "expense_categories" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "new_data")
  VALUES (NEW."updated_by", 'expense_categories', NEW."id", 'insert', json_object('id', NEW."id", 'code', NEW."code", 'name', NEW."name", 'active', NEW."active", 'created_at', NEW."created_at", 'updated_at', NEW."updated_at", 'updated_by', NEW."updated_by", 'deleted_at', NEW."deleted_at"));
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "expense_categories_require_author";
--> statement-breakpoint
CREATE TRIGGER "expense_categories_require_author" BEFORE UPDATE ON "expense_categories" WHEN NEW."updated_at" IS OLD."updated_at" BEGIN
  SELECT RAISE(ABORT, 'expense_categories: set updated_at and updated_by on every update');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "expense_categories_audit_update";
--> statement-breakpoint
CREATE TRIGGER "expense_categories_audit_update" AFTER UPDATE ON "expense_categories" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "old_data", "new_data")
  VALUES (NEW."updated_by", 'expense_categories', NEW."id",
    CASE WHEN OLD."deleted_at" IS NULL AND NEW."deleted_at" IS NOT NULL THEN 'delete' ELSE 'update' END,
    json_object('id', OLD."id", 'code', OLD."code", 'name', OLD."name", 'active', OLD."active", 'created_at', OLD."created_at", 'updated_at', OLD."updated_at", 'updated_by', OLD."updated_by", 'deleted_at', OLD."deleted_at"), json_object('id', NEW."id", 'code', NEW."code", 'name', NEW."name", 'active', NEW."active", 'created_at', NEW."created_at", 'updated_at', NEW."updated_at", 'updated_by', NEW."updated_by", 'deleted_at', NEW."deleted_at"));
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "expense_categories_no_hard_delete";
--> statement-breakpoint
CREATE TRIGGER "expense_categories_no_hard_delete" BEFORE DELETE ON "expense_categories" BEGIN
  SELECT RAISE(ABORT, 'expense_categories: hard delete is not allowed, set deleted_at');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "expenses_audit_insert";
--> statement-breakpoint
CREATE TRIGGER "expenses_audit_insert" AFTER INSERT ON "expenses" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "new_data")
  VALUES (NEW."updated_by", 'expenses', NEW."id", 'insert', json_object('id', NEW."id", 'category_id', NEW."category_id", 'counterparty_id', NEW."counterparty_id", 'status', NEW."status", 'source', NEW."source", 'external_ref', NEW."external_ref", 'title', NEW."title", 'period_month', NEW."period_month", 'due_date', NEW."due_date", 'paid_on', NEW."paid_on", 'currency', NEW."currency", 'amount', NEW."amount", 'description', NEW."description", 'created_at', NEW."created_at", 'updated_at', NEW."updated_at", 'updated_by', NEW."updated_by", 'deleted_at', NEW."deleted_at"));
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "expenses_require_author";
--> statement-breakpoint
CREATE TRIGGER "expenses_require_author" BEFORE UPDATE ON "expenses" WHEN NEW."updated_at" IS OLD."updated_at" BEGIN
  SELECT RAISE(ABORT, 'expenses: set updated_at and updated_by on every update');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "expenses_audit_update";
--> statement-breakpoint
CREATE TRIGGER "expenses_audit_update" AFTER UPDATE ON "expenses" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "old_data", "new_data")
  VALUES (NEW."updated_by", 'expenses', NEW."id",
    CASE WHEN OLD."deleted_at" IS NULL AND NEW."deleted_at" IS NOT NULL THEN 'delete' ELSE 'update' END,
    json_object('id', OLD."id", 'category_id', OLD."category_id", 'counterparty_id', OLD."counterparty_id", 'status', OLD."status", 'source', OLD."source", 'external_ref', OLD."external_ref", 'title', OLD."title", 'period_month', OLD."period_month", 'due_date', OLD."due_date", 'paid_on', OLD."paid_on", 'currency', OLD."currency", 'amount', OLD."amount", 'description', OLD."description", 'created_at', OLD."created_at", 'updated_at', OLD."updated_at", 'updated_by', OLD."updated_by", 'deleted_at', OLD."deleted_at"), json_object('id', NEW."id", 'category_id', NEW."category_id", 'counterparty_id', NEW."counterparty_id", 'status', NEW."status", 'source', NEW."source", 'external_ref', NEW."external_ref", 'title', NEW."title", 'period_month', NEW."period_month", 'due_date', NEW."due_date", 'paid_on', NEW."paid_on", 'currency', NEW."currency", 'amount', NEW."amount", 'description', NEW."description", 'created_at', NEW."created_at", 'updated_at', NEW."updated_at", 'updated_by', NEW."updated_by", 'deleted_at', NEW."deleted_at"));
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "expenses_no_hard_delete";
--> statement-breakpoint
CREATE TRIGGER "expenses_no_hard_delete" BEFORE DELETE ON "expenses" BEGIN
  SELECT RAISE(ABORT, 'expenses: hard delete is not allowed, set deleted_at');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "notes_audit_insert";
--> statement-breakpoint
CREATE TRIGGER "notes_audit_insert" AFTER INSERT ON "notes" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "new_data")
  VALUES (NEW."updated_by", 'notes', NEW."id", 'insert', json_object('id', NEW."id", 'invoice_id', NEW."invoice_id", 'liability_id', NEW."liability_id", 'expense_id', NEW."expense_id", 'body', NEW."body", 'created_at', NEW."created_at", 'updated_at', NEW."updated_at", 'updated_by', NEW."updated_by", 'deleted_at', NEW."deleted_at"));
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "notes_require_author";
--> statement-breakpoint
CREATE TRIGGER "notes_require_author" BEFORE UPDATE ON "notes" WHEN NEW."updated_at" IS OLD."updated_at" BEGIN
  SELECT RAISE(ABORT, 'notes: set updated_at and updated_by on every update');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "notes_audit_update";
--> statement-breakpoint
CREATE TRIGGER "notes_audit_update" AFTER UPDATE ON "notes" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "old_data", "new_data")
  VALUES (NEW."updated_by", 'notes', NEW."id",
    CASE WHEN OLD."deleted_at" IS NULL AND NEW."deleted_at" IS NOT NULL THEN 'delete' ELSE 'update' END,
    json_object('id', OLD."id", 'invoice_id', OLD."invoice_id", 'liability_id', OLD."liability_id", 'expense_id', OLD."expense_id", 'body', OLD."body", 'created_at', OLD."created_at", 'updated_at', OLD."updated_at", 'updated_by', OLD."updated_by", 'deleted_at', OLD."deleted_at"), json_object('id', NEW."id", 'invoice_id', NEW."invoice_id", 'liability_id', NEW."liability_id", 'expense_id', NEW."expense_id", 'body', NEW."body", 'created_at', NEW."created_at", 'updated_at', NEW."updated_at", 'updated_by', NEW."updated_by", 'deleted_at', NEW."deleted_at"));
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "notes_no_hard_delete";
--> statement-breakpoint
CREATE TRIGGER "notes_no_hard_delete" BEFORE DELETE ON "notes" BEGIN
  SELECT RAISE(ABORT, 'notes: hard delete is not allowed, set deleted_at');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "documents_audit_insert";
--> statement-breakpoint
CREATE TRIGGER "documents_audit_insert" AFTER INSERT ON "documents" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "new_data")
  VALUES (NEW."updated_by", 'documents', NEW."id", 'insert', json_object('id', NEW."id", 'bucket', NEW."bucket", 'object_key', NEW."object_key", 'original_filename', NEW."original_filename", 'mime_type', NEW."mime_type", 'size_bytes', NEW."size_bytes", 'sha256', NEW."sha256", 'origin', NEW."origin", 'external_ref', NEW."external_ref", 'created_at', NEW."created_at", 'updated_at', NEW."updated_at", 'updated_by', NEW."updated_by", 'deleted_at', NEW."deleted_at"));
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "documents_require_author";
--> statement-breakpoint
CREATE TRIGGER "documents_require_author" BEFORE UPDATE ON "documents" WHEN NEW."updated_at" IS OLD."updated_at" BEGIN
  SELECT RAISE(ABORT, 'documents: set updated_at and updated_by on every update');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "documents_audit_update";
--> statement-breakpoint
CREATE TRIGGER "documents_audit_update" AFTER UPDATE ON "documents" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "old_data", "new_data")
  VALUES (NEW."updated_by", 'documents', NEW."id",
    CASE WHEN OLD."deleted_at" IS NULL AND NEW."deleted_at" IS NOT NULL THEN 'delete' ELSE 'update' END,
    json_object('id', OLD."id", 'bucket', OLD."bucket", 'object_key', OLD."object_key", 'original_filename', OLD."original_filename", 'mime_type', OLD."mime_type", 'size_bytes', OLD."size_bytes", 'sha256', OLD."sha256", 'origin', OLD."origin", 'external_ref', OLD."external_ref", 'created_at', OLD."created_at", 'updated_at', OLD."updated_at", 'updated_by', OLD."updated_by", 'deleted_at', OLD."deleted_at"), json_object('id', NEW."id", 'bucket', NEW."bucket", 'object_key', NEW."object_key", 'original_filename', NEW."original_filename", 'mime_type', NEW."mime_type", 'size_bytes', NEW."size_bytes", 'sha256', NEW."sha256", 'origin', NEW."origin", 'external_ref', NEW."external_ref", 'created_at', NEW."created_at", 'updated_at', NEW."updated_at", 'updated_by', NEW."updated_by", 'deleted_at', NEW."deleted_at"));
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "documents_no_hard_delete";
--> statement-breakpoint
CREATE TRIGGER "documents_no_hard_delete" BEFORE DELETE ON "documents" BEGIN
  SELECT RAISE(ABORT, 'documents: hard delete is not allowed, set deleted_at');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "document_links_audit_insert";
--> statement-breakpoint
CREATE TRIGGER "document_links_audit_insert" AFTER INSERT ON "document_links" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "new_data")
  VALUES (NEW."updated_by", 'document_links', NEW."id", 'insert', json_object('id', NEW."id", 'document_id', NEW."document_id", 'invoice_id', NEW."invoice_id", 'liability_id', NEW."liability_id", 'expense_id', NEW."expense_id", 'note_id', NEW."note_id", 'created_at', NEW."created_at", 'updated_at', NEW."updated_at", 'updated_by', NEW."updated_by", 'deleted_at', NEW."deleted_at"));
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "document_links_require_author";
--> statement-breakpoint
CREATE TRIGGER "document_links_require_author" BEFORE UPDATE ON "document_links" WHEN NEW."updated_at" IS OLD."updated_at" BEGIN
  SELECT RAISE(ABORT, 'document_links: set updated_at and updated_by on every update');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "document_links_audit_update";
--> statement-breakpoint
CREATE TRIGGER "document_links_audit_update" AFTER UPDATE ON "document_links" BEGIN
  INSERT INTO "audit_log" ("user_id", "table_name", "record_id", "action", "old_data", "new_data")
  VALUES (NEW."updated_by", 'document_links', NEW."id",
    CASE WHEN OLD."deleted_at" IS NULL AND NEW."deleted_at" IS NOT NULL THEN 'delete' ELSE 'update' END,
    json_object('id', OLD."id", 'document_id', OLD."document_id", 'invoice_id', OLD."invoice_id", 'liability_id', OLD."liability_id", 'expense_id', OLD."expense_id", 'note_id', OLD."note_id", 'created_at', OLD."created_at", 'updated_at', OLD."updated_at", 'updated_by', OLD."updated_by", 'deleted_at', OLD."deleted_at"), json_object('id', NEW."id", 'document_id', NEW."document_id", 'invoice_id', NEW."invoice_id", 'liability_id', NEW."liability_id", 'expense_id', NEW."expense_id", 'note_id', NEW."note_id", 'created_at', NEW."created_at", 'updated_at', NEW."updated_at", 'updated_by', NEW."updated_by", 'deleted_at', NEW."deleted_at"));
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "document_links_no_hard_delete";
--> statement-breakpoint
CREATE TRIGGER "document_links_no_hard_delete" BEFORE DELETE ON "document_links" BEGIN
  SELECT RAISE(ABORT, 'document_links: hard delete is not allowed, set deleted_at');
END;
