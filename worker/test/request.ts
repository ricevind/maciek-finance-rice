import { exports, env } from "cloudflare:workers";
import { createDb } from "../db/client.ts";

export const request = (method: string, path: string, body?: unknown) =>
  exports.default.fetch(`http://localhost/api${path}`, {
    method,
    headers: {
      Origin: "http://localhost",
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

export const testDb = createDb(env.DB);
