import { describe, expect, it } from "vitest";
import { evidenceLevels } from "@/lib/award/evidence";
import type { Computed } from "@/lib/compute";

const cell = (status: string, buyerDecision: string | null = null) => ({ evidence: { status }, buyerDecision });
const computed = {
  lines: [
    { line: { id: "L01" }, cells: { a: cell("matched") }, alternatives: {} },
    { line: { id: "L02" }, cells: { a: cell("relocated") }, alternatives: {} },
    { line: { id: "L03" }, cells: { b: cell("image_read") }, alternatives: {} },
    { line: { id: "L04" }, cells: { b: cell("image_read", "Confirmed by Priya") }, alternatives: {} },
    { line: { id: "L05" }, cells: { a: cell("matched", "Corrected by Priya") }, alternatives: {} },
  ],
} as unknown as Computed;

describe("evidenceLevels: how much of an award's value rests on what kind of evidence", () => {
  it("splits lines and rupees into code-checked, person-confirmed and AI-only", () => {
    const alloc = [
      { rfqLineId: "L01", supplierId: "a", value: 100 },
      { rfqLineId: "L02", supplierId: "a", value: 200 },
      { rfqLineId: "L03", supplierId: "b", value: 50 },
      { rfqLineId: "L04", supplierId: "b", value: 25 },
      { rfqLineId: "L05", supplierId: "a", value: 10 },
    ];
    const l = evidenceLevels(alloc, computed);
    expect(l.code).toEqual({ lines: 2, value: 300, ids: ["L01", "L02"] });
    expect(l.person).toEqual({ lines: 2, value: 35, ids: ["L04", "L05"] });
    expect(l.aiOnly).toEqual({ lines: 1, value: 50, ids: ["L03"] });
    expect(l.total).toBe(385);
  });
  it("a line no longer in the comparison counts as AI-only rather than disappearing", () => {
    const l = evidenceLevels([{ rfqLineId: "L99", supplierId: "a", value: 7 }], computed);
    expect(l.aiOnly.lines).toBe(1);
  });
});
