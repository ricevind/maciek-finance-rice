import { env } from "cloudflare:workers";
import OAuthProvider from "@cloudflare/workers-oauth-provider";
import { createMcpHandler, getMcpAuthContext } from "agents/mcp/server";
import { handleAccessRequest } from "./auth/access-handler.ts";
import { isProps } from "./auth/props.ts";
import { supportedScopes } from "./auth/scopes.ts";
import { createServer } from "./server.ts";

// OAuthProvider only lets a request with a valid token reach /mcp, so props are always there.
const mcpHandler = createMcpHandler(() => {
  const props = getMcpAuthContext()?.props;
  if (!isProps(props)) throw new Error("MCP request without a grant");
  return createServer(props, env);
});

export default new OAuthProvider<Env>({
  apiRoute: "/mcp",
  apiHandler: { fetch: (request, bindings: Env, ctx) => mcpHandler(request, bindings, ctx) },
  defaultHandler: { fetch: handleAccessRequest as unknown as ExportedHandlerFetchHandler<Env> },
  authorizeEndpoint: "/authorize",
  tokenEndpoint: "/token",
  clientRegistrationEndpoint: "/register",
  scopesSupported: supportedScopes(),
  resourceMetadata: { resource: env.MCP_RESOURCE },
});
