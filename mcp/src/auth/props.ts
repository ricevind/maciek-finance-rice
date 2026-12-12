// What a grant carries into every MCP request (getMcpAuthContext().props): who signed in and what they allowed.
export type Props = {
  /** The person's Cloudflare Access user id, from the OIDC ID token. */
  sub: string;
  email: string;
  name: string | null;
  /** Granted scopes, e.g. "finance:read", "finance:write". */
  scopes: string[];
};

export const isProps = (value: unknown): value is Props =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as Props).sub === "string" &&
  typeof (value as Props).email === "string" &&
  Array.isArray((value as Props).scopes);
