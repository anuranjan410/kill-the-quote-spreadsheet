import { describe, expect, it } from "vitest";
import type { Cell } from "@/lib/compute";
import { valueTrail } from "@/lib/compute/trail";

const base: Cell = {
  supplierId: "northstar",
  rfqLineId: "L01",
  status: "VERIFIED",
  comparability: "COMPARABLE",
  reasons: [],
  caveats: [],
  raw: { price: 41.2, currency: "INR", basis: "per pcs", priceSource: "explicit" },
  inrPerUnit: 41.2,
  value: 41200,
  formula: "41.2 INR per pcs = ₹41.20 per pcs",
  evidence: { docId: "d1", locator: "Quote!E9", quote: "41.20", status: "matched" },
  sourceFile: "northstar.xlsx",
  confidence: "high",
  notes: null,
  moq: null,
  moqConflict: false,
  vendorDescription: "5-ply RSC",
  formulaCheck: null,
  history: [],
  actions: [],
  buyerDecision: null,
};

describe("valueTrail: one status chip and the steps behind a number", () => {
  it("a value code found where the AI said, with no rule problems, is Checked", () => {
    const t = valueTrail(base);
    expect(t.chip.kind).toBe("checked");
    expect(t.steps.map((s) => s.who)).toEqual(["AI", "Code", "Code", "Code", "You"]);
    expect(t.steps[1].result).toBe("pass");
  });

  it("a photo reading is never Checked until someone confirms it", () => {
    const t = valueTrail({ ...base, status: "NEEDS_REVIEW", caveats: ["Read from a photo; not text-verifiable"], evidence: { ...base.evidence!, status: "image_read" } });
    expect(t.chip.kind).toBe("needs_check");
    expect(t.steps[1].result).toBe("warn");
    expect(t.chip.next).toMatch(/photo/i);
  });

  it("a photo reading the buyer accepted shows the buyer's decision as the reason it is Checked", () => {
    const t = valueTrail({ ...base, evidence: { ...base.evidence!, status: "image_read" }, buyerDecision: "Confirmed by Priya" });
    expect(t.chip.kind).toBe("checked");
    expect(t.steps.at(-1)!.result).toBe("pass");
    expect(t.steps.at(-1)!.text).toMatch(/Priya/);
  });

  it("a blocked value shows Blocked with the first blocking reason as the next step", () => {
    const t = valueTrail({ ...base, status: "NEEDS_REVIEW", comparability: "BLOCKED", reasons: ["Quoted in USD; no buyer-approved FX rate"], value: null });
    expect(t.chip.kind).toBe("blocked");
    expect(t.chip.next).toMatch(/USD/);
  });

  it("a line the supplier did not price is Missing", () => {
    const t = valueTrail({ ...base, status: "NOT_STATED", comparability: "BLOCKED", raw: null, evidence: null, inrPerUnit: null, value: null, reasons: ["Not quoted"] });
    expect(t.chip.kind).toBe("missing");
  });

  it("a spreadsheet formula mismatch adds a failed code step", () => {
    const t = valueTrail({ ...base, status: "CONFLICTING", comparability: "BLOCKED", reasons: ["Formula mismatch"], formulaCheck: { formula: "=C9*D9", cached: 45, computed: 41.2 } });
    expect(t.steps.some((s) => s.title.includes("formula") && s.result === "fail")).toBe(true);
  });
});
