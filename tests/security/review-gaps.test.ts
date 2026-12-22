import { rmSync } from "node:fs";
import ExcelJS from "exceljs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { freshWorkspace } from "../helpers/fresh-workspace";

// Gaps the council review found: injected text, the logged override, no eligible supplier,
// duplicate documents, export against the screen, and survival after a reload.
delete process.env.DEMO_PASSCODE;
let dir = "";
type Handler = (req: Request) => Promise<Response>;
let review: Handler, award: Handler;
const BUYER = { role: "buyer", actor: "Priya (Category buyer)" };
const APPROVER = { role: "approver", actor: "Amit (Finance approver)" };
const base = { qualification: "pass_only", includePartial: true, applyCapacity: true, maxSuppliers: null, excludeSuppliers: [] as string[] };
function req(body: unknown, who: { role: string; actor: string }) {
  return new Request("http://test/api", { method: "POST", headers: { "content-type": "application/json", "x-role": who.role, "x-actor": who.actor }, body: JSON.stringify(body) });
}

beforeAll(async () => {
  dir = await freshWorkspace();
  review = (await import("@/app/api/review/route")).POST;
  award = (await import("@/app/api/award/route")).POST;
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("text in a supplier file that tries to instruct the system", () => {
  it("is flagged as a SECURITY exception for the supplier that sent it, and marked ignored", async () => {
    const { getView } = await import("@/lib/workspace/view");
    const sec = (await getView()).computed.exceptions.filter((e) => e.type === "SECURITY");
    expect(sec.length).toBeGreaterThan(0);
    expect(sec.every((e) => /\(ignored\)/.test(e.title))).toBe(true);
    expect(sec.some((e) => e.supplierId === "ecoboard")).toBe(true);
  });
});

describe("no eligible supplier", () => {
  it("an award that would award no lines is refused with a plain reason", async () => {
    const all = ["northstar", "primecorr", "ecoboard", "metropack", "zenith"];
    const r = await award(req({ action: "submit", params: { ...base, excludeSuppliers: all }, note: "nobody", exclusionsAcknowledged: true }, BUYER));
    expect(r.status).toBe(409);
    expect(JSON.stringify(await r.json())).toMatch(/awards no lines/i);
  });
});

describe("the same document read twice", () => {
  it("does not change the comparison", async () => {
    const { getView } = await import("@/lib/workspace/view");
    const { processDocument } = await import("@/lib/workspace/process");
    const before = (await getView()).computed.inputHash;
    const doc = (await getView()).state.documents.find((d) => d.status === "extracted")!;
    await processDocument(doc.id);
    expect((await getView()).computed.inputHash).toBe(before);
  });
});

describe("the Excel export matches the screen", () => {
  it("has the same total, awarded lines and comparison rows as the scenario", async () => {
    const { getView } = await import("@/lib/workspace/view");
    const { runScenario } = await import("@/lib/award/scenarios");
    const { buildWorkbook } = await import("@/lib/export/xlsx");
    const { state, computed } = await getView();
    const sc = runScenario(computed, state.rfq, base as never);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await buildWorkbook(state.rfq, computed, sc)) as never);
    const ws = wb.getWorksheet("Award scenario")!;
    let total: number | null = null;
    const awarded = new Set<string>();
    ws.eachRow((row) => {
      if (row.getCell(2).value === "TOTAL") total = Number(row.getCell(6).value);
      const id = String(row.getCell(1).value ?? "");
      if (/^L\d\d$/.test(id) && row.getCell(2).value !== "NOT AWARDABLE") awarded.add(id);
    });
    expect(total).toBeCloseTo(sc.total, 2);
    expect(awarded.size).toBe(sc.allocation.length);
    const lineRows: string[] = [];
    wb.getWorksheet("Comparison")!.eachRow((row) => { const id = String(row.getCell(1).value ?? ""); if (/^L\d\d$/.test(id)) lineRows.push(id); });
    expect(lineRows).toEqual(computed.lines.map((l) => l.line.id));
  });
});

describe("after a reload", () => {
  it("a submitted award is still there when the store is read by a new process", async () => {
    const r = await award(req({ action: "submit", params: base, note: "persist check", exclusionsAcknowledged: true }, BUYER));
    expect(r.status).toBe(200);
    const id = (await r.json()).award.id;
    const { FileStore } = await import("@/lib/store/file");
    const fresh = new FileStore(process.env.LOCAL_STORE_DIR!);
    const meta = await fresh.getJSON<{ awards: { id: string; status: string }[] }>("workspace:meta");
    expect(meta?.awards.find((a) => a.id === id)?.status).toBe("PENDING_APPROVAL");
    expect((await fresh.listEvents()).some((e) => e.type === "award_submitted" && e.subject === `award:${id}`)).toBe(true);
  });
});

describe("a failed mandatory answer can be overridden, with a reason on the record", () => {
  it("excludes the supplier until the override, then lets it in, and the ledger names who and why", async () => {
    const { getView } = await import("@/lib/workspace/view");
    const { runScenario } = await import("@/lib/award/scenarios");
    const { getStore } = await import("@/lib/store");
    let v = await getView();
    const pc = v.computed.suppliers.find((s) => s.supplier.id === "primecorr")!;
    const fails = pc.qualification.checks.filter((c) => c.mandatory && c.result === "FAIL");
    expect(fails.length).toBeGreaterThan(0);
    expect(runScenario(v.computed, v.state.rfq, base as never).allocation.some((a) => a.supplierId === "primecorr")).toBe(false);
    for (const f of fails) {
      const r = await review(req({ kind: "accept_answer", supplierId: "primecorr", questionId: f.questionId, result: "PASS", reason: "Renewed certificate sighted by Quality" }, BUYER));
      expect(r.status).toBe(200);
    }
    v = await getView();
    expect(v.computed.suppliers.find((s) => s.supplier.id === "primecorr")!.qualification.status).not.toBe("FAIL");
    const ev = (await getStore().listEvents()).filter((e) => e.subject.includes("primecorr") && /certificate sighted/i.test(e.reason ?? ""));
    expect(ev.length).toBe(fails.length);
    expect(ev.every((e) => e.actor === BUYER.actor)).toBe(true);
  });
  it("a finance approver is not allowed to make that call", async () => {
    const r = await review(req({ kind: "accept_answer", supplierId: "primecorr", questionId: "Q1", result: "PASS", reason: "approver trying" }, APPROVER));
    expect(r.status).toBe(403);
  });
});

describe("certificate holder check on the real documents", () => {
  it("does not wrongly flag a genuine certificate", async () => {
    const { getView } = await import("@/lib/workspace/view");
    const q1 = (id: string) => (async () => (await getView()).computed.suppliers.find((s) => s.supplier.id === id)!.qualification.checks.find((c) => c.questionId === "Q1")!)();
    for (const id of ["northstar", "ecoboard", "zenith"]) {
      const c = await q1(id);
      expect(c.reason, id).not.toMatch(/issued to/);
    }
    const pc = await q1("primecorr"); // overridden earlier in this file, so either still failing or overridden with a name
    expect(pc.result === "FAIL" || Boolean(pc.overriddenBy)).toBe(true);
  });
});
