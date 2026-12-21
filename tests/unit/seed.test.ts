import { describe, expect, it } from "vitest";
import { RFQ } from "../../src/lib/seed/rfq";

describe("seed RFQ", () => {
  it("has 30 unique lines with positive spec weight and qty", () => {
    const ids = RFQ.lines.map((l) => l.id);
    expect(new Set(ids).size).toBe(30);
    for (const l of RFQ.lines) {
      expect(l.weightKgPerUnit).toBeGreaterThan(0);
      expect(l.qty).toBeGreaterThan(0);
    }
  });
  it("has mandatory questions Q1, Q3, Q5, Q6", () => {
    expect(RFQ.questions.filter((q) => q.mandatory).map((q) => q.id)).toEqual(["Q1", "Q3", "Q5", "Q6"]);
  });
});
