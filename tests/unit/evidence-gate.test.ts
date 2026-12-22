import { describe, expect, it } from "vitest";
import type { Computed } from "@/lib/compute";
import { evidenceGate } from "@/lib/award/evidence";

const cell = (status: string, buyerDecision?: boolean) => ({ evidence: { status }, buyerDecision: buyerDecision ? { kind: "accept" } : undefined });
function computed(cells: Record<string, ReturnType<typeof cell>>): Computed {
  return { lines: Object.entries(cells).map(([id, c]) => ({ line: { id }, cells: { s1: c }, alternatives: {} })) } as unknown as Computed;
}
const alloc = (ids: string[]) => ids.map((rfqLineId) => ({ rfqLineId, supplierId: "s1", value: 100 }));

describe("evidenceGate: what may reach an award", () => {
  it("lets code-verified prices through with no prompt", () => {
    const g = evidenceGate(alloc(["L1", "L2"]), computed({ L1: cell("matched"), L2: cell("relocated") }));
    expect(g.blocked).toEqual([]);
    expect(g.needsAck).toEqual([]);
  });
  it("blocks a price whose quote was not found in the document", () => {
    const g = evidenceGate(alloc(["L1"]), computed({ L1: cell("not_found") }));
    expect(g.blocked).toEqual(["L1"]);
  });
  it("asks for an acknowledgement on photo, PDF-unverified and misplaced evidence", () => {
    const g = evidenceGate(alloc(["L1", "L2", "L3"]), computed({ L1: cell("image_read"), L2: cell("pdf_unverified"), L3: cell("elsewhere") }));
    expect(g.blocked).toEqual([]);
    expect(g.needsAck).toEqual(["L1", "L2", "L3"]);
  });
  it("treats a value a person accepted or corrected as confirmed, whatever the status", () => {
    const g = evidenceGate(alloc(["L1", "L2"]), computed({ L1: cell("not_found", true), L2: cell("image_read", true) }));
    expect(g.blocked).toEqual([]);
    expect(g.needsAck).toEqual([]);
  });
});
