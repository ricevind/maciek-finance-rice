import type { McpServer } from "@modelcontextprotocol/server";
import { CONTRACT_VERSION } from "../../../worker/rpc/contract.ts";
import type { Props } from "../auth/props.ts";
import type { FinanceRpc } from "./client.ts";

type Handler = (
  input: Record<string, unknown>,
) => Promise<{ isError?: boolean; content: { text: string }[] }>;

/** Captures what the server registers, so tests call tool handlers directly. */
export const fakeServer = () => {
  const tools = new Map<string, { config: { annotations?: Record<string, boolean> }; handler: Handler }>();
  const server = {
    registerTool: (name: string, config: never, handler: Handler) => tools.set(name, { config, handler }),
  } as unknown as McpServer;
  const call = async (name: string, input: Record<string, unknown> = {}) => {
    const tool = tools.get(name);
    if (!tool) throw new Error(`no tool ${name}`);
    const result = await tool.handler(input);
    return { isError: result.isError ?? false, text: result.content[0]!.text };
  };
  return { server, tools, call };
};

export type Calls = { method: string; args: unknown[] }[];

/** A finance binding that records calls and answers from `answers` (default `{ ok: true, data: null }`). */
export const fakeFinance = (
  answers: Partial<Record<keyof FinanceRpc, unknown>> = {},
  version = CONTRACT_VERSION,
) => {
  const calls: Calls = [];
  const binding = new Proxy(
    {},
    {
      get:
        (_target, method: string) =>
        async (...args: unknown[]) => {
          if (method === "contractVersion") return version;
          calls.push({ method, args });
          if (method in answers) {
            const answer = answers[method as keyof FinanceRpc];
            if (answer instanceof Error) throw answer;
            return answer;
          }
          return { ok: true, data: null };
        },
    },
  ) as FinanceRpc;
  return { binding, calls };
};

export const props = (scopes = ["finance:read", "finance:write"]): Props => ({
  sub: "access-sub-1",
  email: "ada@example.com",
  name: "Ada",
  scopes,
});
