import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema.ts";

export const createDb = (database: D1Database) => drizzle(database, { schema });
