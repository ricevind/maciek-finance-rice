// Prints the audit-trigger migration for the current schema.
// Usage: npm run db:audit-triggers -- migrations/<NNNN>_<name>.sql
import { writeFileSync } from "node:fs";
import { auditTriggersMigration } from "../worker/db/audit-triggers.ts";

const [target] = process.argv.slice(2);
const sql = `${auditTriggersMigration()}\n`;
if (target) writeFileSync(target, sql);
else process.stdout.write(sql);
