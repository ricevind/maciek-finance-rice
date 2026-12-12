/** Scope → what it allows, shown on the consent screen. */
export const SCOPES = {
  "finance:read": "read invoices, expenses, liabilities, notes and the dashboard in Maciek Finance",
  "finance:write":
    "add invoices, expenses, categories and liabilities, mark them paid, edit schedules, record and confirm payments and save notes in Maciek Finance",
} as const;

export const READ = "finance:read";
export const WRITE = "finance:write";

/** Every scope the server offers. */
export const supportedScopes = () => Object.keys(SCOPES);

/**
 * The scopes a grant gets. MCP clients mostly ask for none; then the person gets every scope, as the
 * consent screen lists. A client that asks for scopes gets only the ones that exist, possibly none.
 */
export const grantedScopes = (requested: readonly string[]) => {
  const supported = supportedScopes();
  return requested.length === 0 ? supported : requested.filter((scope) => supported.includes(scope));
};
