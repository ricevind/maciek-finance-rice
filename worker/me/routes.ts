import { zValidator } from "@hono/zod-validator";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { deleteCookie } from "hono/cookie";
import { z } from "zod";
import { ACCESS_JWT_HEADER } from "../auth/access.ts";
import type { CurrentUserEnv } from "../auth/current-user.ts";
import { fetchIdentityName, NAME_MAX_LENGTH } from "../auth/identity-name.ts";
import { createDb } from "../db/client.ts";
import { users } from "../db/schema.ts";

const ACCESS_APP_COOKIE = "CF_Authorization";

const updateMeBody = z.object({
  name: z
    .string()
    .trim()
    .max(NAME_MAX_LENGTH)
    .nullable()
    .transform((value) => value || null),
});

export const meRoutes = new Hono<CurrentUserEnv>()
  .get("/", async (c) => {
    const { email, expiresAt } = c.get("identity");
    const user = await createDb(c.env.DB)
      .select({ name: users.name })
      .from(users)
      .where(eq(users.id, c.get("userId")))
      .get();
    const name = user?.name ?? null;
    const accessToken = c.req.header(ACCESS_JWT_HEADER);
    const defaultName =
      name === null && accessToken ? await fetchIdentityName(c.env.ACCESS_TEAM_DOMAIN, accessToken) : null;
    return c.json({ email, name, defaultName, sessionExpiresAt: expiresAt });
  })
  .patch("/", zValidator("json", updateMeBody), async (c) => {
    const { name } = c.req.valid("json");
    const user = await createDb(c.env.DB)
      .update(users)
      .set({ name })
      .where(eq(users.id, c.get("userId")))
      .returning({ name: users.name })
      .get();
    return c.json({ name: user?.name ?? null });
  })
  // Dropping the app cookie makes the next page load go through Access, which issues a
  // fresh session silently while the Access login (global session) is still valid.
  .post("/session/renew", (c) => {
    const { hostname } = new URL(c.req.url);
    deleteCookie(c, ACCESS_APP_COOKIE, { path: "/", secure: true });
    deleteCookie(c, ACCESS_APP_COOKIE, { path: "/", secure: true, domain: hostname });
    return c.body(null, 204);
  });
