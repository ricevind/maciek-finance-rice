import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const createdAt = () =>
  integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`);

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull().unique(),
  name: text("name"),
  createdAt: createdAt(),
});

export const userIdentities = sqliteTable(
  "user_identities",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider", { enum: ["cf_access"] }).notNull(),
    providerSubject: text("provider_subject").notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("user_identities_provider_subject_unique").on(table.provider, table.providerSubject),
    index("user_identities_user_id_idx").on(table.userId),
  ],
);
