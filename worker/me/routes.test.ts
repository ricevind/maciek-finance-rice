import { describe, expect, it } from "vitest";
import { request } from "../test/request.ts";

describe("/api/me", () => {
  it("returns the signed-in identity", async () => {
    const response = await request("GET", "/me");

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ email: "dev@localhost", name: null });
  });

  it("renames the user and trims the name", async () => {
    const response = await request("PATCH", "/me", { name: "  Maciek " });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ name: "Maciek" });
  });

  it("rejects a name over the limit", async () => {
    const response = await request("PATCH", "/me", { name: "x".repeat(51) });

    expect(response.status).toBe(400);
  });
});
