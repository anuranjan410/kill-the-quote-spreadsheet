import { describe, expect, it } from "vitest";
import { runScenario } from "../../src/lib/award/scenarios";
import { compute } from "../../src/lib/compute";
import type { ExtractedAnswer } from "../../src/lib/domain/types";
import { RFQ } from "../../src/lib/seed/rfq";
import { doc, extraction, line, state } from "./fixtures";

const ev = { docId: "x", locator: "line 1", quote: "x", status: "matched" as const };
const passing = (capacity: string): { answers: ExtractedAnswer[]; certificates: { type: string; holder: null; certNumber: string; validUntil: string; evidence: typeof ev }[] } => ({
  answers: [
    { questionId: "Q1", answer: "Yes", confidence: "high", evidence: ev },
    { questionId: "Q3", answer: "Yes", confidence: "high", evidence: ev },
    { questionId: "Q4", answer: capacity, confidence: "high", evidence: ev },
    { questionId: "Q5", answer: "12 days", confidence: "high", evidence: ev },
    { questionId: "Q6", answer: "Yes", confidence: "high", evidence: ev },
  ],
  certificates: [{ type: "ISO 9001:2015", holder: null, certNumber: "C", validUntil: "2027-12-31", evidence: ev }],
});

// L01 qty 20000, L02 15000, L03 12000 → monthly 6667, 5000, 4000
function scenarioState(opts: { ecoCap: string; primeQualified?: boolean }) {
  const docs = [doc("n", "northstar", "2026-12-11"), doc("e", "ecoboard", "2026-12-12"), doc("p", "primecorr", "2026-12-13")];
  const xs = [
    extraction("n", "northstar", [line("L01", 11), line("L02", 15), line("L03", 20, { moq: 1000 })], passing("1,20,000 units")),
    extraction("e", "ecoboard", [line("L01", 10), line("L02", 14), line("L03", 19)], passing(opts.ecoCap)),
    extraction("p", "primecorr", [line("L01", 9), line("L02", 13), line("L03", 18)], {
      ...passing("2,00,000"),
      certificates: opts.primeQualified ? passing("x").certificates : [{ type: "ISO 9001:2015", holder: null, certNumber: "P", validUntil: "2026-10-31", evidence: ev }],
    }),
  ];
  return compute(state(docs, xs));
}
const only3 = { lines: ["L01", "L02", "L03"] };

describe("what-if FX after a rate is approved", () => {
  // MetroPack-like supplier quoting USD 0.12/pcs; finance approved ₹84.6.
  function usdState() {
    const docs = [doc("n", "northstar", "2026-12-11"), doc("m", "metropack", "2026-12-12")];
    const xs = [
      extraction("n", "northstar", [line("L01", 11)], passing("1,20,000 units")),
      extraction("m", "metropack", [line("L01", 0.12, { currency: "USD" })], passing("1,20,000 units")),
    ];
    return compute(state(docs, xs, { fx: [{ currency: "USD", inrPerUnit: 84.6, source: "RBI ref 20 Dec", approvedBy: "Amit", at: "2026-12-20T10:00:00Z" }] }));
  }
  it("a what-if rate still changes USD prices, and is labelled hypothetical", () => {
    const base = runScenario(usdState(), RFQ, { lines: ["L01"] });
    expect(base.allocation[0].inrPerUnit).toBeCloseTo(0.12 * 84.6, 2);
    expect(base.hypothetical).toBe(false);
    const what = runScenario(usdState(), RFQ, { lines: ["L01"], hypotheticalUsdInr: 60 });
    expect(what.allocation[0].inrPerUnit).toBeCloseTo(0.12 * 60, 2);
    expect(what.hypothetical).toBe(true);
  });
});

describe("minimum order above the RFQ quantity", () => {
  // Northstar is cheapest on L03 (qty 12,000) but will only sell 20,000.
  function moqState() {
    const docs = [doc("n", "northstar", "2026-12-11"), doc("e", "ecoboard", "2026-12-12")];
    const xs = [
      extraction("n", "northstar", [line("L03", 15, { moq: 20000 })], passing("1,20,000 units")),
      extraction("e", "ecoboard", [line("L03", 19)], passing("60,000")),
    ];
    return compute(state(docs, xs));
  }
  it("the cell says so first, is not plain comparable, and raises a review exception", () => {
    const c = moqState();
    const cell = c.lines.find((l) => l.line.id === "L03")!.cells.northstar;
    expect(cell.moqConflict).toBe(true);
    expect(cell.comparability).toBe("PARTIALLY_COMPARABLE");
    expect(cell.caveats[0]).toMatch(/minimum order 20,000.*12,000/i);
    expect(c.exceptions.some((e) => e.type === "MOQ" && e.supplierId === "northstar" && e.rfqLineId === "L03")).toBe(true);
  });
  it("the award passes over it and states why, with its price", () => {
    const r = runScenario(moqState(), RFQ, { lines: ["L03"] });
    expect(r.allocation[0].supplierId).toBe("ecoboard");
    expect(r.allocation[0].passedOver).toEqual([expect.objectContaining({ supplierId: "northstar", inrPerUnit: 15, reason: expect.stringMatching(/minimum order 20,000/i) })]);
  });
});

describe("award scenarios", () => {
  it("cheapest per line among qualified suppliers excludes the failed one", () => {
    const r = runScenario(scenarioState({ ecoCap: "60,000" }), RFQ, only3);
    expect(r.excludedSuppliers.find((x) => x.supplierId === "primecorr")?.reason).toMatch(/Q1/);
    expect(r.allocation.map((a) => a.supplierId)).toEqual(["ecoboard", "ecoboard", "ecoboard"]);
    expect(r.total).toBe(10 * 20000 + 14 * 15000 + 19 * 12000);
  });

  it("capacity moves the line with the smallest extra cost per unit of volume", () => {
    // EcoBoard can take 10,000/month: all three lines need 15,667 → something must move to Northstar.
    const r = runScenario(scenarioState({ ecoCap: "10,000" }), RFQ, only3);
    expect(r.capacityMoves.length).toBeGreaterThan(0);
    for (const m of r.capacityMoves) expect(m.to).toBe("northstar");
    const ecoVol = r.capacityUse.find((u) => u.supplierId === "ecoboard")!;
    expect(ecoVol.volumePerMonth).toBeLessThanOrEqual(10000);
    expect(r.total).toBeGreaterThan(r.baselines.cheapestPerLineNoCapacity!);
  });

  it("reports infeasible when nobody can absorb the overflow", () => {
    const r = runScenario(scenarioState({ ecoCap: "1,000" }), RFQ, { ...only3, onlySuppliers: ["ecoboard"] });
    expect(r.infeasible[0]).toMatch(/over its stated capacity/);
  });

  it("max suppliers = 1 picks the cheapest single supplier covering most lines", () => {
    const r = runScenario(scenarioState({ ecoCap: "60,000", primeQualified: true }), RFQ, { ...only3, maxSuppliers: 1 });
    expect(new Set(r.allocation.map((a) => a.supplierId))).toEqual(new Set(["primecorr"]));
    expect(r.notes.join(" ")).toMatch(/combinations checked/);
  });

  it("including review-status suppliers changes nothing for a FAIL", () => {
    const r = runScenario(scenarioState({ ecoCap: "60,000" }), RFQ, { ...only3, qualification: "pass_and_review" });
    expect(r.eligibleSuppliers).not.toContain("primecorr");
  });

  it("conditional discount is never applied in the base case", () => {
    const c = scenarioState({ ecoCap: "60,000", primeQualified: true });
    c.suppliers.find((s) => s.supplier.id === "primecorr")!.discounts.push({ pct: 2, condition: "total order value exceeding ₹10,00,000 (ex-GST)", evidence: ev });
    const base = runScenario(c, RFQ, only3);
    expect(base.discounts.every((d) => !d.applied)).toBe(true);
    const withD = runScenario(c, RFQ, { ...only3, applyConditionalDiscounts: true });
    const d = withD.discounts.find((x) => x.supplierId === "primecorr")!;
    expect(d.applied).toBe(withD.supplierTotals.find((s) => s.supplierId === "primecorr")!.value > 1000000);
  });

  it("MOQ above line quantity removes the option", () => {
    const docs = [doc("n", "northstar", "2026-12-11")];
    const c = compute(state(docs, [extraction("n", "northstar", [line("L14", 200, { moq: 5000 })], passing("1,00,000"))]));
    const r = runScenario(c, RFQ, { lines: ["L14"] });
    expect(r.unawardable[0].reason).toMatch(/minimum order 5,000 above qty 2,000/);
  });
});
