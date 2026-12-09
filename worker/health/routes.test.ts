import { exports } from "cloudflare:workers";
import { expect, it } from "vitest";

it("responds with ok status", async () => {
  const response = await exports.default.fetch("http://localhost/api/health");

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});
