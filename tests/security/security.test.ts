import { rmSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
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
  it("approving the same rate twice (double click) records it once", async () => {
    const r = await review(req({ kind: "approve_fx", currency: "USD", inrPerUnit: 84.6, source: "RBI ref" }, APPROVER));
    expect((await r.json()).duplicate).toBe(true);
    const { getMeta } = await import("@/lib/workspace/state");
    expect((await getMeta()).fx).toHaveLength(1);
  });
  it("when an approver PIN is configured, finance actions need it", async () => {
    process.env.APPROVER_PASSCODE = "4321";
    try {
      const no = await review(req({ kind: "approve_fx", currency: "USD", inrPerUnit: 85, source: "RBI ref 2" }, APPROVER));
      expect(no.status).toBe(401);
      expect((await no.json()).needApproverPin).toBe(true);
      const wrong = await review(req({ kind: "approve_fx", currency: "USD", inrPerUnit: 85, source: "RBI ref 2" }, APPROVER, { "x-approver-passcode": "0000" }));
      expect(wrong.status).toBe(401);
      expect((await wrong.json()).error).toMatch(/incorrect/i);
      const { getStore } = await import("@/lib/store");
      expect((await getStore().listEvents()).some((e) => e.type === "approver_pin_failed")).toBe(true);
      const yes = await review(req({ kind: "approve_fx", currency: "USD", inrPerUnit: 84.6, source: "RBI ref" }, APPROVER, { "x-approver-passcode": "4321" }));
      expect(yes.status).toBe(200);
    } finally {
      delete process.env.APPROVER_PASSCODE;
    }
  });
  it("in production, finance actions are refused when no approver PIN is configured", async () => {
    vi.stubEnv("NODE_ENV", "production");
    delete process.env.APPROVER_PASSCODE;
    delete process.env.ALLOW_OPEN_APPROVER;
    try {
      const r = await review(req({ kind: "approve_fx", currency: "USD", inrPerUnit: 84.6, source: "RBI ref" }, APPROVER));
      expect(r.status).toBe(403);
      expect((await r.json()).error).toMatch(/APPROVER_PASSCODE/);
      process.env.ALLOW_OPEN_APPROVER = "1";
      const open = await review(req({ kind: "approve_fx", currency: "USD", inrPerUnit: 84.6, source: "RBI ref" }, APPROVER));
      expect(open.status).toBe(200);
    } finally {
      vi.unstubAllEnvs();
      delete process.env.ALLOW_OPEN_APPROVER;
    }
  });
  it("an alternative spec needs a named Quality sign-off", async () => {
    const r = await review(req({ kind: "accept_alternative", supplierId: "ecoboard", rfqLineId: "L30", reason: "cheaper" }, BUYER));
    expect(r.status).toBe(400);
  });
});

describe("value decisions and input limits", () => {
  it("the finance approver cannot correct a supplier price", async () => {
    const r = await review(req({ kind: "correct_value", supplierId: "zenith", rfqLineId: "L01", price: 1, currency: "INR", basis: { per: 1, unit: "pcs" }, reason: "approver tweak" }, APPROVER));
    expect(r.status).toBe(403);
  });
  it("a box weight far from the spec weight is refused", async () => {
    const r = await review(req({ kind: "set_weight", rfqLineId: "L03", weightKgPerUnit: 0.000001, reason: "ok reason" }, BUYER));
    expect(r.status).toBe(400);
    expect(JSON.stringify(await r.json())).toMatch(/between/);
  });
  it("a price per sheets on a pcs line is refused", async () => {
    const r = await review(req({ kind: "correct_value", supplierId: "northstar", rfqLineId: "L05", price: 43, currency: "INR", basis: { per: 1, unit: "sheets" }, reason: "per sheet" }, BUYER));
    expect(r.status).toBe(400);
  });
  it("a write from a tab opened before a reset is refused", async () => {
    const r = await review(req({ kind: "reject_value", supplierId: "ecoboard", rfqLineId: "L01", reason: "old tab" }, BUYER, { "x-workspace": "1999-01-01T00:00:00.000Z" }));
    expect(r.status).toBe(409);
    expect(JSON.stringify(await r.json())).toMatch(/reset/);
  });
  it("undo of a decision that does not exist is refused, not silently ok", async () => {
    const r = await review(req({ kind: "undo", index: 9999 }, BUYER));
    expect(r.status).toBe(409);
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
  it("a second identical submission (double click) does not file a second award", async () => {
    const r = await award(req({ action: "submit", params, note: "base case", exclusionsAcknowledged: true }, BUYER));
    const body = await r.json();
    expect(body.duplicate).toBe(true);
    expect(body.award.id).toBe(id);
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
  it("a stale pending award can still be rejected (so it does not pile up)", async () => {
    const r = await award(req({ action: "decide", id, decision: "REJECTED", comment: "stale, resubmit" }, APPROVER));
    expect(r.status).toBe(200);
  });
  it("an approved award is reported as changed once its inputs change", async () => {
    const { getView } = await import("@/lib/workspace/view");
    const { awardDrift } = await import("@/lib/award/drift");
    const ok = await award(req({ action: "submit", params, note: "second try", exclusionsAcknowledged: true }, BUYER));
    const a2 = (await ok.json()).award;
    expect((await award(req({ action: "decide", id: a2.id, decision: "APPROVED", comment: "approved" }, APPROVER))).status).toBe(200);
    let v = await getView();
    expect(awardDrift(v.state.awards.find((a) => a.id === a2.id)!, v.computed)).toBeNull();
    await review(req({ kind: "reject_value", supplierId: "zenith", rfqLineId: "L02", reason: "changed after approval" }, BUYER));
    v = await getView();
    expect(awardDrift(v.state.awards.find((a) => a.id === a2.id)!, v.computed)).toMatch(/changed after/i);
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
