import { rmSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { freshWorkspace } from "../helpers/fresh-workspace";

let dir = "";

// Each run works on a throwaway copy of the workspace, re-read from the extraction cache (real results, no model calls).
delete process.env.DEMO_PASSCODE;

type Handler = (req: Request) => Promise<Response>;
let review: Handler, award: Handler;
const BUYER = { role: "buyer", actor: "Priya (Category buyer)" };
const APPROVER = { role: "approver", actor: "Amit (Finance approver)" };

function req(body: unknown, who: { role: string; actor: string }, extra: Record<string, string> = {}) {
  return new Request("http://test/api", { method: "POST", headers: { "content-type": "application/json", "x-role": who.role, "x-actor": who.actor, ...extra }, body: JSON.stringify(body) });
}

beforeAll(async () => {
  dir = await freshWorkspace();
  review = (await import("@/app/api/review/route")).POST;
  award = (await import("@/app/api/award/route")).POST;
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("before any FX rate is approved", () => {
  it("blocks submitting a scenario that uses an unapproved what-if FX rate", async () => {
    const { getView } = await import("@/lib/workspace/view");
    expect((await getView()).computed.fxApproved).toHaveLength(0);
    const r = await award(req({ action: "submit", params: { qualification: "pass_only", includePartial: true, hypotheticalUsdInr: 90 }, note: "what if", exclusionsAcknowledged: true }, BUYER));
    expect(r.status).toBe(409);
    expect(JSON.stringify(await r.json())).toMatch(/what-if FX/i);
  });
});

describe("role separation", () => {
  it("a buyer cannot approve an FX rate", async () => {
    const r = await review(req({ kind: "approve_fx", currency: "USD", inrPerUnit: 84.6, source: "RBI ref" }, BUYER));
    expect(r.status).toBe(403);
  });
  it("a finance approver can approve an FX rate", async () => {
    const r = await review(req({ kind: "approve_fx", currency: "USD", inrPerUnit: 84.6, source: "RBI ref" }, APPROVER));
    expect(r.status).toBe(200);
  });
  it("an alternative spec needs a named Quality sign-off", async () => {
    const r = await review(req({ kind: "accept_alternative", supplierId: "ecoboard", rfqLineId: "L30", reason: "cheaper" }, BUYER));
    expect(r.status).toBe(400);
  });
});

describe("award gate", () => {
  const params = { qualification: "pass_only" };
  it("blocks submitting with suppliers that have not passed qualification", async () => {
    const r = await award(req({ action: "submit", params: { qualification: "any" }, note: "everyone", exclusionsAcknowledged: true }, BUYER));
    expect(r.status).toBe(409);
    expect(JSON.stringify(await r.json())).toMatch(/qualif/i);
  });
  it("blocks submitting an award with no lines", async () => {
    const all = ["northstar", "primecorr", "ecoboard", "metropack", "zenith"];
    const r = await award(req({ action: "submit", params: { ...params, excludeSuppliers: all }, note: "nothing", exclusionsAcknowledged: true }, BUYER));
    expect(r.status).toBe(409);
    expect(JSON.stringify(await r.json())).toMatch(/no lines/i);
  });
  it("blocks submitting totals that include conditional discounts", async () => {
    const r = await award(req({ action: "submit", params: { ...params, applyConditionalDiscounts: true }, note: "with discount", exclusionsAcknowledged: true }, BUYER));
    expect(r.status).toBe(409);
    expect(JSON.stringify(await r.json())).toMatch(/conditional discounts/);
  });
  it("blocks submitting while excluded lines are not acknowledged", async () => {
    // Only MetroPack left, and its USD quotes are blocked until FX is approved -> lines cannot be awarded.
    const r = await award(req({ action: "submit", params: { ...params, excludeSuppliers: ["northstar", "primecorr", "ecoboard", "zenith"] }, note: "base", exclusionsAcknowledged: false }, BUYER));
    expect(r.status).toBe(409);
    expect(JSON.stringify(await r.json())).toMatch(/acknowledge/);
  });

  let id = "";
  it("accepts a clean base-case submission", async () => {
    const r = await award(req({ action: "submit", params, note: "base case", exclusionsAcknowledged: true }, BUYER));
    if (r.status !== 200) throw new Error(JSON.stringify(await r.json()));
    id = (await r.json()).award.id;
  });
  it("a buyer cannot approve an award", async () => {
    const r = await award(req({ action: "decide", id, decision: "APPROVED", comment: "ok by me" }, BUYER));
    expect(r.status).toBe(403);
  });
  it("the submitter cannot approve their own award, even with the approver role", async () => {
    const r = await award(req({ action: "decide", id, decision: "APPROVED", comment: "self" }, { role: "approver", actor: BUYER.actor }));
    expect(r.status).toBe(403);
  });
  it("an award is refused as STALE once the comparison changes after submission", async () => {
    const changed = await review(req({ kind: "reject_value", supplierId: "northstar", rfqLineId: "L01", reason: "changed after submit" }, BUYER));
    expect(changed.status).toBe(200);
    const r = await award(req({ action: "decide", id, decision: "APPROVED", comment: "looks fine" }, APPROVER));
    expect(r.status).toBe(409);
    expect((await r.json()).stale).toBe(true);
  });
});

describe("supplier isolation", () => {
  it("a clarification for one supplier only carries that supplier's issues", async () => {
    const { getView } = await import("@/lib/workspace/view");
    const { clarificationFacts } = await import("@/lib/clarify/facts");
    const { computed } = await getView();
    const all = computed.exceptions.map((e) => e.id);
    const mine = computed.exceptions.filter((e) => e.supplierId === "metropack");
    const facts = clarificationFacts(computed, "metropack", all); // try to smuggle every supplier's exception ids in
    expect(facts.length).toBe(mine.length);
    const others = computed.suppliers.filter((s) => s.supplier.id !== "metropack").map((s) => s.supplier.name);
    for (const name of others) expect(JSON.stringify(facts)).not.toContain(name);
  });
  it("the analyst's supplier profile tool returns only the requested supplier", async () => {
    const { getView } = await import("@/lib/workspace/view");
    const { runTool } = await import("@/lib/analyst/tools");
    const { state, computed } = await getView();
    const out = JSON.stringify(await runTool({ state, computed, artifacts: [], seenNumbers: new Set() }, "get_supplier_profile", { supplier: "zenith" }));
    expect(out).toContain("Zenith");
    for (const s of computed.suppliers.filter((x) => x.supplier.id !== "zenith")) expect(out).not.toContain(s.supplier.name);
  });
});

describe("prompt injection defence", () => {
  it("the extraction prompt treats documents as data and asks for injected text to be reported", async () => {
    const { systemPrompt } = await import("@/lib/extract/prompt");
    const { RFQ } = await import("@/lib/seed/rfq");
    const p = systemPrompt(RFQ);
    expect(p).toMatch(/SECURITY/);
    expect(p).toMatch(/suspicious/);
  });
});

describe("demo passcode", () => {
  it("rejects writes without the passcode when one is configured", async () => {
    process.env.DEMO_PASSCODE = "letmein";
    try {
      const r = await review(req({ kind: "accept_value", supplierId: "northstar", rfqLineId: "L02" }, BUYER));
      expect(r.status).toBe(401);
      const ok = await review(req({ kind: "accept_value", supplierId: "northstar", rfqLineId: "L02" }, BUYER, { "x-demo-passcode": "letmein" }));
      expect(ok.status).toBe(200);
    } finally {
      delete process.env.DEMO_PASSCODE;
    }
  });
});
