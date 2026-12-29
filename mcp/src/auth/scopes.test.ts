import { describe, expect, it } from "vitest";
import { grantedScopes, supportedScopes } from "./scopes.ts";

describe("scopes", () => {
  it("offers finance read and write", () => {
    expect(supportedScopes()).toEqual(["finance:read", "finance:write"]);
  });

  it("grants every scope when the client asks for none, and only known ones otherwise", () => {
    expect(grantedScopes([])).toEqual(["finance:read", "finance:write"]);
    expect(grantedScopes(["finance:read", "admin"])).toEqual(["finance:read"]);
    expect(grantedScopes(["admin"])).toEqual([]);
  });
});
