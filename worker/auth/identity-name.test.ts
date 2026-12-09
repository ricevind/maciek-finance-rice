import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchIdentityName } from "./identity-name.ts";

const mockIdentityResponse = (response: Response) =>
  vi.spyOn(globalThis, "fetch").mockResolvedValue(response);

describe("fetchIdentityName", () => {
  afterEach(() => vi.restoreAllMocks());

  it("asks Access for the identity with the app token", async () => {
    const fetchSpy = mockIdentityResponse(Response.json({ name: "  Ada Lovelace " }));

    expect(await fetchIdentityName("team.cloudflareaccess.com", "token")).toBe("Ada Lovelace");
    const [url, init] = fetchSpy.mock.calls[0] ?? [];
    expect(url).toBe("https://team.cloudflareaccess.com/cdn-cgi/access/get-identity");
    expect(new Headers(init?.headers).get("Cookie")).toBe("CF_Authorization=token");
  });

  it("caps a long name", async () => {
    mockIdentityResponse(Response.json({ name: "x".repeat(80) }));
    expect(await fetchIdentityName("team", "token")).toHaveLength(50);
  });

  it.each([
    ["no name", Response.json({ email: "a@example.com" })],
    ["a blank name", Response.json({ name: "  " })],
    ["a non-string name", Response.json({ name: 42 })],
    ["an error", new Response("nope", { status: 401 })],
    ["invalid JSON", new Response("<html>")],
  ])("returns null for %s", async (_case, response) => {
    mockIdentityResponse(response);
    expect(await fetchIdentityName("team", "token")).toBeNull();
  });
});
