import { describe, expect, it } from "vitest";
import { parseMoney } from "./money.ts";

describe("parseMoney", () => {
  it("reads Polish and dotted amounts as minor units", () => {
    expect(parseMoney("1 234,56")).toBe(123_456);
    expect(parseMoney("1234.5")).toBe(123_450);
    expect(parseMoney("12 zł")).toBe(1_200);
    expect(parseMoney("0,1")).toBe(10);
  });

  it("rejects empty and malformed text", () => {
    expect(parseMoney("")).toBeNull();
    expect(parseMoney("12,345")).toBeNull();
    expect(parseMoney("abc")).toBeNull();
    expect(parseMoney("-5")).toBeNull();
  });
});
