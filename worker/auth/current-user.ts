import { and, eq, sql } from "drizzle-orm";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import { createDb } from "../db/client.ts";
import { userIdentities, users } from "../db/schema.ts";
import type { AccessAuthEnv, AccessIdentity } from "./access.ts";

export type CurrentUserEnv = {
  Bindings: Env;
  Variables: AccessAuthEnv["Variables"] & { userId: number };
};

const ACCESS_PROVIDER = "cf_access";

type Db = ReturnType<typeof createDb>;

const findUserId = async (db: Db, identity: AccessIdentity) => {
  const row = await db
    .select({ userId: userIdentities.userId })
    .from(userIdentities)
    .where(
      and(eq(userIdentities.provider, ACCESS_PROVIDER), eq(userIdentities.providerSubject, identity.sub)),
    )
    .get();
  return row?.userId;
};

const createUserWithIdentity = (db: Db, identity: AccessIdentity) => {
  const userId = sql<number>`(${db.select({ id: users.id }).from(users).where(eq(users.email, identity.email))})`;
  return db.batch([
    db.insert(users).values({ email: identity.email }),
    db.insert(userIdentities).values({ userId, provider: ACCESS_PROVIDER, providerSubject: identity.sub }),
  ]);
};

export const currentUser = createMiddleware<CurrentUserEnv>(async (c, next) => {
  const db = createDb(c.env.DB);
  const identity = c.get("identity");

  let userId = await findUserId(db, identity);
  if (userId === undefined) {
    // A failed batch is either a concurrent first request (identity now exists) or an
    // email owned by another account, which must never be auto-linked.
    await createUserWithIdentity(db, identity).catch(() => undefined);
    userId = await findUserId(db, identity);
  }
  if (userId === undefined) throw new HTTPException(409, { message: "Account conflict" });

  c.set("userId", userId);
  await next();
});
