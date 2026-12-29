import { McpServer } from "@modelcontextprotocol/server";
import type { Props } from "./auth/props.ts";
import { registerFinanceTools } from "./finance/tools.ts";

const INSTRUCTIONS =
  "Maciek Finance is a company's shared finance tracker: income invoices, expenses by category, and long-term " +
  "liabilities with installment schedules and a buffer. Everyone signed in sees and edits the same data, and " +
  "every change is saved under the signed-in person's name in the audit log. Money is integer grosze " +
  "(1 250,00 zł is 125000), dates YYYY-MM-DD, months YYYY-MM. Liabilities are never expenses.";

/** One MCP server per request, with the tools the signed-in person's scopes allow. */
export const createServer = (props: Props, env: Env) => {
  const server = new McpServer(
    { name: "maciek-finance-mcp-rice", version: "0.1.0" },
    { instructions: INSTRUCTIONS },
  );
  registerFinanceTools(server, props, env);
  return server;
};
