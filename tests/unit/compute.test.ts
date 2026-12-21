import { describe, expect, it } from "vitest";
import { compute } from "../../src/lib/compute";
import { normalisePrice } from "../../src/lib/compute/normalise";
import { RFQ } from "../../src/lib/seed/rfq";
import { doc, extraction, line, state } from "./fixtures";

const L = (id: string) => RFQ.lines.find((l) => l.id === id)!;
const cellOf = (c: ReturnType<typeof compute>, sid: string, lid: string) => c.lines.find((r) => r.line.id === lid)!.cells[sid];

describe("normalisePrice", () => {
  it("per 100 pcs → per piece", () => {
    expect(normalisePrice(4300, "INR", { per: 100, unit: "pcs" }, L("L05"), []).inrPerUnit).toBe(43);
  });
  it("per bundle of 25 → per unit", () => {
    expect(normalisePrice(25, "INR", { per: 1, unit: "bundle", bundleSize: 25 }, L("L15"), []).inrPerUnit).toBe(1);
  });
  it("per bundle without size is blocked", () => {
    expect(normalisePrice(25, "INR", { per: 1, unit: "bundle" }, L("L15"), []).blocked).toMatch(/bundle size/);
  });
  it("per kg uses spec weight and adds a caveat", () => {
    const r = normalisePrice(52, "INR", { per: 1, unit: "kg" }, L("L05"), []);
    expect(r.inrPerUnit).toBeCloseTo(44.2, 6);
    expect(r.caveats[0]).toMatch(/spec weight 0.85/);
  });
  it("USD is blocked without approved FX and converted with it", () => {
    expect(normalisePrice(2, "USD", { per: 1, unit: "pcs" }, L("L13"), []).blocked).toMatch(/FX/);
    const ok = normalisePrice(2, "USD", { per: 1, unit: "pcs" }, L("L13"), [{ currency: "USD", inrPerUnit: 84.5, source: "RBI ref", approvedBy: "Amit", at: "2026-12-21T00:00:00Z" }]);
    expect(ok.inrPerUnit).toBe(169);
  });
});

describe("compute — status and comparability", () => {
  it("formula/cache mismatch blocks until the buyer picks a value", () => {
    const l5 = line("L05", 4300, { basis: { per: 100, unit: "pcs" }, formulaCheck: { formula: "=E9/100", cached: 4.3, computed: 43 } });
    const s = state([doc("n1", "northstar", "2026-12-11")], [extraction("n1", "northstar", [l5])]);
    let c = cellOf(compute(s), "northstar", "L05");
    expect(c.status).toBe("CONFLICTING");
    expect(c.comparability).toBe("BLOCKED");
    expect(c.value).toBeNull();
    s.overrides.push({ kind: "pick_formula_value", supplierId: "northstar", rfqLineId: "L05", choice: "computed", at: "t", by: "Priya" });
    c = cellOf(compute(s), "northstar", "L05");
    expect(c.comparability).toBe("COMPARABLE");
    expect(c.inrPerUnit).toBe(43);
  });

  it("alternative spec sits in its own slot and is excluded until accepted", () => {
    const alt = line("L30", 118, { isAlternative: true, alternativeNote: "5-ply instead of 7-ply" });
    const s = state([doc("e1", "ecoboard", "2026-12-12")], [extraction("e1", "ecoboard", [alt])]);
    let r = compute(s).lines.find((x) => x.line.id === "L30")!;
    expect(r.cells.ecoboard.comparability).toBe("BLOCKED");
    expect(r.alternatives.ecoboard.comparability).toBe("BLOCKED");
    s.overrides.push({ kind: "accept_alternative", supplierId: "ecoboard", rfqLineId: "L30", at: "t", by: "Meera", reason: "MR 5-ply passed BCT" });
    r = compute(s).lines.find((x) => x.line.id === "L30")!;
    expect(r.cells.ecoboard.comparability).not.toBe("BLOCKED");
    expect(r.cells.ecoboard.inrPerUnit).toBe(118);
  });

  it("a clarification that supersedes in full makes the revision authoritative and applies corrections", () => {
    const docs = [doc("z1", "zenith", "2026-12-12T10:14"), doc("z2", "zenith", "2026-12-14T16:40"), doc("z2a", "zenith", "2026-12-14T16:40", { parentId: "z2" }), doc("z3", "zenith", "2026-12-15T11:05")];
    const xs = [
      extraction("z1", "zenith", [line("L05", 52, { basis: { per: 1, unit: "kg" } }), line("L08", 52, { basis: { per: 1, unit: "kg" } })], { terms: { freight: "extra_actuals", freightNote: null, freightEvidence: null, discounts: [], paymentTermsDays: 60, validityDays: null, leadTimeDays: 12, gstNote: null, currencyNote: null } }),
      extraction("z2", "zenith", [], { terms: { freight: "included", freightNote: null, freightEvidence: null, discounts: [], paymentTermsDays: null, validityDays: null, leadTimeDays: null, gstNote: null, currencyNote: null } }),
      extraction("z2a", "zenith", [line("L05", 45.1), line("L08", 7.45)], { revision: { kind: "revision", revisionLabel: "Rev 1", supersedes: "none", supersededLines: [], statement: null, evidence: null, corrections: [] } }),
      extraction("z3", "zenith", [], {
        terms: null,
        revision: {
          kind: "clarification",
          revisionLabel: null,
          supersedes: "all",
          supersededLines: [],
          statement: "Rev 1 supersedes our email of 12 Dec in full",
          evidence: null,
          corrections: [{ rfqLineId: "L08", price: 74.5, currency: "INR", basis: { per: 1, unit: "pcs" }, evidence: { docId: "z3", locator: "line 2", quote: "should read ₹74.50", status: "matched" } }],
        },
      }),
    ];
    const c = compute(state(docs, xs));
    expect(cellOf(c, "zenith", "L05").inrPerUnit).toBe(45.1);
    expect(cellOf(c, "zenith", "L05").status).toBe("VERIFIED");
    expect(cellOf(c, "zenith", "L08").inrPerUnit).toBe(74.5);
    expect(cellOf(c, "zenith", "L08").history.some((h) => h.price === 52 && h.superseded)).toBe(true);
    expect(c.suppliers.find((s) => s.supplier.id === "zenith")!.freight).toBe("included");
  });

  it("a later document with a different price but no supersession statement is CONFLICTING", () => {
    const docs = [doc("a", "zenith", "2026-12-12"), doc("b", "zenith", "2026-12-14")];
    const c = compute(state(docs, [extraction("a", "zenith", [line("L01", 10)]), extraction("b", "zenith", [line("L01", 11)])]));
    expect(cellOf(c, "zenith", "L01").status).toBe("CONFLICTING");
    expect(cellOf(c, "zenith", "L01").comparability).toBe("BLOCKED");
  });

  it("'same as last year' resolves from the buyer's contract but stays blocked until confirmed", () => {
    const s = state([doc("z", "zenith", "2026-12-12")], [extraction("z", "zenith", [line("L15", null, { priceSource: "historical_reference", basis: null })])]);
    let cell = cellOf(compute(s), "zenith", "L15");
    expect(cell.comparability).toBe("BLOCKED");
    expect(cell.reasons[0]).toMatch(/KHA\/PKG\/2025-26\/031/);
    s.overrides.push({ kind: "confirm_historical", supplierId: "zenith", rfqLineId: "L15", at: "t", by: "Priya" });
    cell = cellOf(compute(s), "zenith", "L15");
    expect(cell.inrPerUnit).toBe(9.6);
    expect(cell.comparability).not.toBe("BLOCKED");
  });

  it("unreadable photo value is blocked with no number; legible photo value is partially comparable", () => {
    const img = { docId: "m", locator: "image", quote: "1.?8", status: "image_read" as const };
    const s = state(
      [doc("m", "metropack", "2026-12-13")],
      [extraction("m", "metropack", [line("L13", null, { evidence: img, confidence: "low", currency: "USD" }), line("L01", 0.122, { currency: "USD", evidence: { ...img, quote: "0.122" } })])],
      { fx: [{ currency: "USD", inrPerUnit: 84.5, source: "x", approvedBy: "Amit", at: "2026-12-21T00:00:00Z" }] },
    );
    const c = compute(s);
    expect(cellOf(c, "metropack", "L13").comparability).toBe("BLOCKED");
    expect(cellOf(c, "metropack", "L13").inrPerUnit).toBeNull();
    expect(cellOf(c, "metropack", "L01").comparability).toBe("PARTIALLY_COMPARABLE");
  });

  it("a failed document does not break other suppliers", () => {
    const docs = [doc("p", "primecorr", "2026-12-13", { status: "failed", error: "timeout" }), doc("n", "northstar", "2026-12-11")];
    const c = compute(state(docs, [extraction("n", "northstar", [line("L01", 11)])]));
    expect(cellOf(c, "primecorr", "L01").status).toBe("EXTRACTION_FAILED");
    expect(cellOf(c, "northstar", "L01").comparability).toBe("COMPARABLE");
    expect(c.exceptions.some((e) => e.type === "EXTRACTION_FAILED")).toBe(true);
  });

  it("a buyer correction wins over the extracted value, also after re-extraction", () => {
    const s = state([doc("n", "northstar", "2026-12-11")], [extraction("n", "northstar", [line("L02", 99)])]);
    s.overrides.push({ kind: "correct_value", supplierId: "northstar", rfqLineId: "L02", price: 14.2, currency: "INR", basis: { per: 1, unit: "pcs" }, at: "t", by: "Priya", reason: "typo confirmed by phone" });
    expect(cellOf(compute(s), "northstar", "L02").inrPerUnit).toBe(14.2);
    s.extractions.n = extraction("n", "northstar", [line("L02", 98)]);
    expect(cellOf(compute(s), "northstar", "L02").inrPerUnit).toBe(14.2);
  });

  it("a ₹0 normalised price is blocked, never counted", () => {
    const s = state([doc("n", "northstar", "2026-12-11")], [extraction("n", "northstar", [line("L01", 0.001)])]);
    const c = cellOf(compute(s), "northstar", "L01");
    expect(c.comparability).toBe("BLOCKED");
    expect(c.reasons.join(" ")).toMatch(/₹0/);
  });

  it("a price far below the other quotes for the line is blocked until the buyer confirms it", () => {
    const docs = [doc("n", "northstar", "2026-12-11"), doc("z", "zenith", "2026-12-11"), doc("e", "ecoboard", "2026-12-11")];
    const ex = [extraction("n", "northstar", [line("L01", 1)]), extraction("z", "zenith", [line("L01", 11)]), extraction("e", "ecoboard", [line("L01", 10.5)])];
    const s = state(docs, ex);
    const low = cellOf(compute(s), "northstar", "L01");
    expect(low.comparability).toBe("BLOCKED");
    expect(low.reasons.join(" ")).toMatch(/other quotes/);
    expect(cellOf(compute(s), "zenith", "L01").comparability).toBe("COMPARABLE");
    s.overrides.push({ kind: "accept_value", supplierId: "northstar", rfqLineId: "L01", at: "2026-12-21T10:00:00Z", by: "Priya", reason: "confirmed by phone" });
    expect(cellOf(compute(s), "northstar", "L01").comparability).not.toBe("BLOCKED");
  });

  it("a buyer correction to an absurd value is caught by the same check", () => {
    const docs = [doc("n", "northstar", "2026-12-11"), doc("z", "zenith", "2026-12-11"), doc("e", "ecoboard", "2026-12-11")];
    const ex = [extraction("n", "northstar", [line("L01", 10.2)]), extraction("z", "zenith", [line("L01", 11)]), extraction("e", "ecoboard", [line("L01", 10.5)])];
    const s = state(docs, ex);
    s.overrides.push({ kind: "correct_value", supplierId: "zenith", rfqLineId: "L01", price: 1, currency: "INR", basis: { per: 1, unit: "pcs" }, at: "2026-12-21T11:00:00Z", by: "Amit", reason: "tweak" });
    expect(cellOf(compute(s), "zenith", "L01").comparability).toBe("BLOCKED");
  });

  it("totals exclude blocked lines and say so", () => {
    const s = state([doc("n", "northstar", "2026-12-11")], [extraction("n", "northstar", [line("L01", 10), line("L02", null)])]);
    const sum = compute(s).suppliers.find((x) => x.supplier.id === "northstar")!;
    expect(sum.comparableValue).toBe(10 * 20000);
    expect(sum.coverageLine).toMatch(/1\/30 lines · 29 excluded/);
  });
});

describe("qualification", () => {
  it("expired ISO certificate fails; 'on request' test reports need review", () => {
    const ev = { docId: "c", locator: "page 1", quote: "x", status: "matched" as const };
    const s = state(
      [doc("p", "primecorr", "2026-12-13")],
      [
        extraction("p", "primecorr", [line("L01", 10)], {
          answers: [
            { questionId: "Q1", answer: "Yes, certificate enclosed", confidence: "high", evidence: ev },
            { questionId: "Q3", answer: "Available on request", confidence: "high", evidence: ev },
            { questionId: "Q5", answer: "10 days", confidence: "high", evidence: ev },
            { questionId: "Q6", answer: "60 days accepted", confidence: "high", evidence: ev },
          ],
          certificates: [{ type: "ISO 9001:2015", holder: "PrimeCorr", certNumber: "X1", validUntil: "2026-10-31", evidence: ev }],
        }),
      ],
    );
    const q = compute(s).suppliers.find((x) => x.supplier.id === "primecorr")!.qualification;
    expect(q.checks.find((c) => c.questionId === "Q1")!.result).toBe("FAIL");
    expect(q.checks.find((c) => c.questionId === "Q3")!.result).toBe("NEEDS_REVIEW");
    expect(q.status).toBe("FAIL");
  });
});
