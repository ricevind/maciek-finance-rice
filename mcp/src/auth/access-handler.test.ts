import { sign } from "hono/jwt";
import { afterEach, describe, expect, it, vi } from "vitest";
import { verifyIdToken } from "./access-handler.ts";

const env = {
  ACCESS_CLIENT_ID: "client-1",
  ACCESS_ISSUER: "https://team.cloudflareaccess.com/cdn-cgi/access/sso/oidc/client-1",
  ACCESS_JWKS_URL: "https://team.cloudflareaccess.com/cdn-cgi/access/sso/oidc/client-1/jwks",
} as Env;

const generateKeys = async () =>
  (await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;

const jwk = async (key: CryptoKey) => ({
  ...((await crypto.subtle.exportKey("jwk", key)) as JsonWebKey & { kty: string }),
  kid: "key-1",
  alg: "RS256",
});

const keys = await generateKeys();
const publicJwk = await jwk(keys.publicKey);
const privateJwk = await jwk(keys.privateKey);

const token = (claims: Record<string, unknown>) =>
  sign(
    { iss: env.ACCESS_ISSUER, aud: env.ACCESS_CLIENT_ID, exp: Math.floor(Date.now() / 1000) + 60, ...claims },
    privateJwk,
    "RS256",
  );

afterEach(() => vi.unstubAllGlobals());

describe("verifyIdToken", () => {
  it("returns the person from a valid Access ID token", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ keys: [publicJwk] }));
    expect(
      await verifyIdToken(env, await token({ sub: "u-1", email: "ada@example.com", name: "Ada" })),
    ).toEqual({
      sub: "u-1",
      email: "ada@example.com",
      name: "Ada",
    });
  });

  it("rejects another audience, another issuer, an expired token or a missing email", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ keys: [publicJwk] }));
    const person = { sub: "u-1", email: "ada@example.com" };
    expect(await verifyIdToken(env, await token({ ...person, aud: "other-app" }))).toBeNull();
    expect(await verifyIdToken(env, await token({ ...person, iss: "https://evil.example.com" }))).toBeNull();
    expect(await verifyIdToken(env, await token({ ...person, exp: 1 }))).toBeNull();
    expect(await verifyIdToken(env, await token({ sub: "u-1" }))).toBeNull();
  });

  it("rejects a token signed by another key", async () => {
    const otherJwk = await jwk((await generateKeys()).publicKey);
    vi.stubGlobal("fetch", async () => Response.json({ keys: [otherJwk] }));
    expect(await verifyIdToken(env, await token({ sub: "u-1", email: "ada@example.com" }))).toBeNull();
  });
});
