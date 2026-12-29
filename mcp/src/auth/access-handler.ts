// Sign-in through a Cloudflare Access for SaaS (OIDC) app: the same Access login and policy as maciek-finance-rice.
// Adapted from Cloudflare's remote-mcp-cf-access demo (MIT, see ./oauth-utils.ts); the ID token is checked
// against the JWKS with issuer and audience, and the grant carries only who signed in and the scopes.
import type { AuthRequest, OAuthHelpers } from "@cloudflare/workers-oauth-provider";
import { verifyWithJwks } from "hono/jwt";
import {
  addApprovedClient,
  createOAuthState,
  fetchUpstreamAuthToken,
  generateCSRFProtection,
  getUpstreamAuthorizeUrl,
  isClientApproved,
  OAuthError,
  renderApprovalDialog,
  validateCSRFToken,
  validateOAuthState,
} from "./oauth-utils.ts";
import type { Props } from "./props.ts";
import { grantedScopes, SCOPES } from "./scopes.ts";

type EnvWithOAuth = Env & { OAUTH_PROVIDER: OAuthHelpers };

const JWKS_CACHE_SECONDS = 3600;

const describeServer = () =>
  `Lets your AI assistant work with Maciek Finance as you: ${Object.values(SCOPES).join("; ")}.`;

const redirectToAccess = async (
  request: Request,
  env: Env,
  oauthReqInfo: AuthRequest,
  headers = new Headers(),
) => {
  const { stateToken, codeChallenge } = await createOAuthState(
    oauthReqInfo,
    env.OAUTH_KV,
    env.COOKIE_ENCRYPTION_KEY,
  );
  headers.set(
    "Location",
    getUpstreamAuthorizeUrl({
      upstream_url: env.ACCESS_AUTHORIZATION_URL,
      client_id: env.ACCESS_CLIENT_ID,
      redirect_uri: new URL("/callback", request.url).href,
      scope: "openid email profile",
      state: stateToken,
      code_challenge: codeChallenge,
    }),
  );
  return new Response(null, { status: 302, headers });
};

/** Verifies the Access ID token's signature, issuer, audience and expiry; returns the person or null. */
export const verifyIdToken = async (env: Env, idToken: string) => {
  const payload = await verifyWithJwks(
    idToken,
    {
      jwks_uri: env.ACCESS_JWKS_URL,
      allowedAlgorithms: ["RS256"],
      verification: { iss: env.ACCESS_ISSUER, aud: env.ACCESS_CLIENT_ID },
    },
    { cf: { cacheEverything: true, cacheTtl: JWKS_CACHE_SECONDS } },
  ).catch(() => null);
  if (!payload || typeof payload.sub !== "string" || typeof payload.email !== "string") return null;
  return {
    sub: payload.sub,
    email: payload.email,
    name: typeof payload.name === "string" ? payload.name : null,
  };
};

const toResponse = (error: unknown) => {
  if (error instanceof OAuthError) return error.toResponse();
  console.error("authorize error", error);
  return new Response("Internal server error", { status: 500 });
};

export const handleAccessRequest = async (request: Request, env: EnvWithOAuth): Promise<Response> => {
  const { pathname, searchParams } = new URL(request.url);

  if (request.method === "GET" && pathname === "/authorize") {
    const oauthReqInfo = await env.OAUTH_PROVIDER.parseAuthRequest(request);
    if (!oauthReqInfo.clientId) return new Response("Invalid request", { status: 400 });

    if (await isClientApproved(request, oauthReqInfo.clientId, env.COOKIE_ENCRYPTION_KEY)) {
      return redirectToAccess(request, env, oauthReqInfo);
    }
    const { token: csrfToken, setCookie } = generateCSRFProtection();
    return renderApprovalDialog(request, {
      client: await env.OAUTH_PROVIDER.lookupClient(oauthReqInfo.clientId),
      server: { name: "maciek-finance-mcp-rice", description: describeServer() },
      state: { oauthReqInfo },
      csrfToken,
      setCookie,
    });
  }

  if (request.method === "POST" && pathname === "/authorize") {
    try {
      const formData = await request.formData();
      const { clearCookie } = validateCSRFToken(formData, request);
      const encodedState = formData.get("state");
      if (typeof encodedState !== "string") return new Response("Missing state", { status: 400 });
      let state: { oauthReqInfo?: AuthRequest };
      try {
        state = JSON.parse(atob(encodedState));
      } catch {
        return new Response("Invalid state", { status: 400 });
      }
      if (!state.oauthReqInfo?.clientId) return new Response("Invalid request", { status: 400 });

      const headers = new Headers();
      headers.append(
        "Set-Cookie",
        await addApprovedClient(request, state.oauthReqInfo.clientId, env.COOKIE_ENCRYPTION_KEY),
      );
      headers.append("Set-Cookie", clearCookie);
      return redirectToAccess(request, env, state.oauthReqInfo, headers);
    } catch (error) {
      return toResponse(error);
    }
  }

  if (request.method === "GET" && pathname === "/callback") {
    let oauthReqInfo: AuthRequest;
    let codeVerifier: string;
    try {
      ({ oauthReqInfo, codeVerifier } = await validateOAuthState(
        request,
        env.OAUTH_KV,
        env.COOKIE_ENCRYPTION_KEY,
      ));
    } catch (error) {
      return toResponse(error);
    }
    if (!oauthReqInfo.clientId) return new Response("Invalid OAuth request data", { status: 400 });

    const [, idToken, errorResponse] = await fetchUpstreamAuthToken({
      upstream_url: env.ACCESS_TOKEN_URL,
      client_id: env.ACCESS_CLIENT_ID,
      client_secret: env.ACCESS_CLIENT_SECRET,
      code: searchParams.get("code") ?? undefined,
      redirect_uri: new URL("/callback", request.url).href,
      code_verifier: codeVerifier,
    });
    if (errorResponse) return errorResponse;

    const person = await verifyIdToken(env, idToken);
    if (!person) return new Response("Sign-in could not be verified", { status: 401 });

    const scopes = grantedScopes(oauthReqInfo.scope);
    const props: Props = { ...person, scopes };
    const { redirectTo } = await env.OAUTH_PROVIDER.completeAuthorization({
      request: oauthReqInfo,
      userId: person.sub,
      metadata: { label: person.email },
      scope: scopes,
      props,
    });
    return Response.redirect(redirectTo, 302);
  }

  return new Response("Not found", { status: 404 });
};
