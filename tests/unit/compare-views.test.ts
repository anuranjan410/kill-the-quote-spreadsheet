import { describe, expect, it } from "vitest";
import type { Computed } from "@/lib/compute";
import { bestEligible, coverage, coverageTakeaway, heatmapRows, heatmapTakeaway } from "@/lib/compare/views";

type C = { raw: object | null; comparability: string; inrPerUnit: number | null; moqConflict?: boolean; caveats?: string[]; reasons?: string[] };
const q = (inrPerUnit: number | null, comparability = "COMPARABLE", extra: Partial<C> = {}): C => ({ raw: {}, comparability, inrPerUnit, moqConflict: false, caveats: [], reasons: [], ...extra });
const none: C = { raw: null, comparability: "BLOCKED", inrPerUnit: null, reasons: ["Not quoted"], caveats: [] };

const sup = (id: string, status: string) => ({ supplier: { id, name: `${id} Ltd` }, qualification: { status } });
const c = {
  suppliers: [sup("a", "PASS"), sup("b", "PASS"), sup("x", "FAIL")],
  lines: [
    { line: { id: "L01", description: "box 1" }, cells: { a: q(100), b: q(110), x: q(90) }, alternatives: {} },
    // a is blocked (USD, no rate), b has a minimum-order conflict, x is not eligible: no eligible baseline
    { line: { id: "L02", description: "box 2" }, cells: { a: q(50, "BLOCKED", { reasons: ["Quoted in USD"] }), b: q(40, "PARTIALLY_COMPARABLE", { moqConflict: true, caveats: ["Minimum order above qty"] }), x: q(45) }, alternatives: {} },
    { line: { id: "L03", description: "box 3" }, cells: { a: q(20, "PARTIALLY_COMPARABLE", { caveats: ["Freight extra"] }), b: none, x: none }, alternatives: {} },
  ],
} as unknown as Computed;

describe("compare views: one set of definitions for every chart", () => {
  it("best eligible price skips blocked, not-eligible and minimum-order-conflict quotes", () => {
    expect(bestEligible(c.lines[0], c.suppliers)).toBe(100);
    expect(bestEligible(c.lines[1], c.suppliers)).toBeNull();
    expect(bestEligible(c.lines[2], c.suppliers)).toBe(20);
  });

  it("heatmap: % above best eligible; cheaper ineligible quotes go negative; missing values are never 0", () => {
    const [r1, r2, r3] = heatmapRows(c.lines, c.suppliers);
    expect(r1.cells.map((x) => x.pct)).toEqual([0, 10, -10]);
    expect(r1.cells[2].eligible).toBe(false);
    expect(r2.best).toBeNull();
    expect(r2.cells[0].state).toBe("excluded");
    expect(r2.cells.every((x) => x.pct === null)).toBe(true);
    expect(r3.cells[1].state).toBe("not_quoted");
    expect(r3.cells[1].pct).toBeNull();
    expect(r3.cells[0].caveated).toBe(true);
  });

  it("coverage counts sum to the number of lines for every supplier", () => {
    const cov = coverage(c.lines, c.suppliers);
    for (const s of cov) expect(s.comparable + s.caveat + s.excluded + s.notQuoted).toBe(3);
    expect(cov[0]).toMatchObject({ supplierId: "a", comparable: 1, caveat: 1, excluded: 1, notQuoted: 0 });
    expect(cov[1]).toMatchObject({ supplierId: "b", comparable: 1, caveat: 1, excluded: 0, notQuoted: 1 });
  });

  it("takeaways are one plain sentence from the same numbers", () => {
    expect(heatmapTakeaway(heatmapRows(c.lines, c.suppliers), c.suppliers)).toBe("a Ltd is within 5% of the best eligible price on 2 of 3 lines. 1 line has no eligible quote.");
    expect(coverageTakeaway(coverage(c.lines, c.suppliers), c.suppliers, 3)).toBe("Every supplier has usable prices on 2 of 3 lines.");
    const uneven = coverage(c.lines.slice(0, 1).concat([{ ...c.lines[2] }]), c.suppliers);
    expect(coverageTakeaway(uneven, c.suppliers, 2)).toBe("Most usable lines: a Ltd (2 of 2). Fewest: b Ltd and x Ltd (not eligible) (1 of 2).");
  });

  it("no eligible supplier gives a reason, not a ranking", () => {
    const cs = c.suppliers.map((s) => ({ ...s, qualification: { status: "FAIL" } })) as Computed["suppliers"];
    expect(heatmapTakeaway(heatmapRows(c.lines, cs), cs)).toMatch(/No supplier passed/);
  });
});
