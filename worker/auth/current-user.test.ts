import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { createDb } from "../db/client.ts";
import { userIdentities, users } from "../db/schema.ts";
import type { AccessIdentity } from "./access.ts";
import { type CurrentUserEnv, currentUser } from "./current-user.ts";

const requestAs = (identity: Omit<AccessIdentity, "expiresAt">) =>
  new Hono<CurrentUserEnv>()
    .use((c, next) => {
      c.set("identity", { ...identity, expiresAt: null });
      return next();
    })
    .use(currentUser)
    .get("/", (c) => c.json({ userId: c.get("userId") }))
    .request("/", {}, env);

const db = createDb(env.DB);

describe("currentUser", () => {
  it("creates a user and identity on first request", async () => {
    const response = await requestAs({ sub: "new-sub", email: "new@example.com" });
    const { userId } = await response.json<{ userId: number }>();

    expect(response.status).toBe(200);
    const user = await db.select().from(users).where(eq(users.id, userId)).get();
    expect(user?.email).toBe("new@example.com");
    const identity = await db.select().from(userIdentities).where(eq(userIdentities.userId, userId)).get();
    expect(identity).toMatchObject({ provider: "cf_access", providerSubject: "new-sub" });
  });

  it("reuses the existing user on later requests", async () => {
    const identity = { sub: "repeat-sub", email: "repeat@example.com" };
    const first = await (await requestAs(identity)).json<{ userId: number }>();
    const second = await (await requestAs(identity)).json<{ userId: number }>();

    expect(second.userId).toBe(first.userId);
  });

  it("resolves concurrent first requests to one user", async () => {
    const identity = { sub: "race-sub", email: "race@example.com" };
    const responses = await Promise.all([requestAs(identity), requestAs(identity)]);
    const bodies = await Promise.all(responses.map((r) => r.json<{ userId: number }>()));

    expect(responses.map((r) => r.status)).toEqual([200, 200]);
    expect(bodies[0].userId).toBe(bodies[1].userId);
  });

  it("refuses to link a new subject to an email owned by another account", async () => {
    await requestAs({ sub: "owner-sub", email: "taken@example.com" });
    const response = await requestAs({ sub: "intruder-sub", email: "taken@example.com" });

    expect(response.status).toBe(409);
    const identity = await db
      .select()
      .from(userIdentities)
      .where(eq(userIdentities.providerSubject, "intruder-sub"))
      .get();
    expect(identity).toBeUndefined();
  });
});
