import { describe, expect, it } from "vitest";
import { addMonths, countOf, daysLateText, shiftMonth } from "./format.ts";

describe("format", () => {
  it("picks Polish plural forms", () => {
    expect(countOf(1, ["rata", "raty", "rat"])).toBe("1 rata");
    expect(countOf(3, ["rata", "raty", "rat"])).toBe("3 raty");
    expect(countOf(12, ["rata", "raty", "rat"])).toBe("12 rat");
    expect(countOf(22, ["rata", "raty", "rat"])).toBe("22 raty");
    expect(daysLateText(1)).toBe("1 dzień po terminie");
  });

  it("moves months and clamps the day", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2026-01-10", 2, 31)).toBe("2026-03-31");
  });
});
