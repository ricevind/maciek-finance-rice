import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import { verifyWithJwks } from "hono/jwt";

export type AccessIdentity = {
  sub: string;
  email: string;
  // Unix seconds when the Access app session ends; null under the dev bypass.
  expiresAt: number | null;
};

export type AccessAuthEnv = {
  Bindings: Env;
  Variables: { identity: AccessIdentity };
};

export const ACCESS_JWT_HEADER = "Cf-Access-Jwt-Assertion";
const ACCESS_CERTS_CACHE_SECONDS = 3600;
const DEV_IDENTITY: AccessIdentity = { sub: "dev-user", email: "dev@localhost", expiresAt: null };

const unauthorized = () => new HTTPException(401, { message: "Unauthorized" });

export const accessAuth = createMiddleware<AccessAuthEnv>(async (c, next) => {
  // Statically replaced by Vite, so the bypass is stripped from production bundles.
  if (import.meta.env.DEV) {
    c.set("identity", DEV_IDENTITY);
    return next();
  }

  const token = c.req.header(ACCESS_JWT_HEADER);
  if (!token) throw unauthorized();

  const issuer = `https://${c.env.ACCESS_TEAM_DOMAIN}`;
  const payload = await verifyWithJwks(
    token,
    {
      jwks_uri: `${issuer}/cdn-cgi/access/certs`,
      allowedAlgorithms: ["RS256"],
      verification: { iss: issuer, aud: c.env.ACCESS_AUD },
    },
    { cf: { cacheEverything: true, cacheTtl: ACCESS_CERTS_CACHE_SECONDS } },
  ).catch(() => {
    throw unauthorized();
  });

  if (
    typeof payload.sub !== "string" ||
    typeof payload.email !== "string" ||
    typeof payload.exp !== "number"
  ) {
    throw unauthorized();
  }

  c.set("identity", { sub: payload.sub, email: payload.email, expiresAt: payload.exp });
  await next();
});
