import ExcelJS from "exceljs";
import type { ScenarioResult } from "../award/scenarios";
import type { Computed } from "../compute";
import type { Rfq } from "../domain/types";

const STATUS_FILL: Record<string, string> = { COMPARABLE: "FFD9F2E3", PARTIALLY_COMPARABLE: "FFFFF1C2", BLOCKED: "FFE5E7EB" };

/** Excel the VP can open: award, full comparison with statuses and evidence references, exceptions. */
export async function buildWorkbook(rfq: Rfq, c: Computed, scenario: ScenarioResult | null): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Kill the Quote Spreadsheet (prototype)";
  const names = Object.fromEntries(c.suppliers.map((s) => [s.supplier.id, s.supplier.name]));

  const info = wb.addWorksheet("Read me");
  info.addRows([
    [rfq.title],
    [`${rfq.id} · ${rfq.buyerOrg}`],
    ["All supplier data in this prototype is SYNTHETIC."],
    [`Generated ${new Date().toISOString()} · comparison state hash ${c.inputHash}`],
    ["Prices are INR per RFQ unit, ex-GST. Blocked values are excluded from totals, never treated as zero."],
  ]);
  info.getColumn(1).width = 110;

  if (scenario) {
    const ws = wb.addWorksheet("Award scenario");
    ws.addRow(["Coverage", scenario.coverageLine]);
    ws.addRow(["Eligible suppliers", scenario.eligibleSuppliers.map((s) => names[s]).join(", ")]);
    for (const e of scenario.excludedSuppliers) ws.addRow(["Excluded", `${names[e.supplierId]}: ${e.reason}`]);
    for (const n of scenario.notes) ws.addRow(["Note", n]);
    ws.addRow([]);
    const h = ws.addRow(["Line", "Description", "Qty", "Awarded to", "₹/unit", "Value ₹", "Comparability", "Runner-up", "Runner-up ₹/unit", "Caveats"]);
    h.font = { bold: true };
    for (const a of scenario.allocation)
      ws.addRow([a.rfqLineId, a.description, a.qty, names[a.supplierId], a.inrPerUnit, a.value, a.comparability, a.runnerUp ? names[a.runnerUp.supplierId] : "", a.runnerUp?.inrPerUnit ?? "", a.caveats.join("; ")]);
    for (const u of scenario.unawardable) ws.addRow([u.rfqLineId, "NOT AWARDABLE", "", "", "", "", "BLOCKED", "", "", u.reason]);
    ws.addRow([]);
    ws.addRow(["", "TOTAL", "", "", "", scenario.total]).font = { bold: true };
    for (const m of scenario.capacityMoves) ws.addRow(["Capacity move", `${m.rfqLineId}: ${names[m.from]} → ${names[m.to]}`, "", "", "", m.extraCost]);
    ws.columns.forEach((col, i) => (col.width = [8, 44, 9, 30, 10, 14, 22, 28, 14, 60][i] ?? 14));
  }

  const cmp = wb.addWorksheet("Comparison");
  const hdr = ["Line", "Description", "Qty", "UOM", ...c.suppliers.flatMap((s) => [`${s.supplier.name} ₹/unit`, "Status", "Evidence"])];
  cmp.addRow(hdr).font = { bold: true };
  for (const row of c.lines) {
    const vals: (string | number)[] = [row.line.id, row.line.description + (row.line.dimsMm ? ` ${row.line.dimsMm}` : ""), row.line.qty, row.line.uom];
    for (const s of c.suppliers) {
      const cell = row.cells[s.supplier.id];
      vals.push(cell.inrPerUnit ?? "", `${cell.comparability}${cell.reasons[0] ? `: ${cell.reasons[0]}` : ""}`, cell.evidence ? `${cell.sourceFile} @ ${cell.evidence.locator}: "${cell.evidence.quote}"` : "");
    }
    const r = cmp.addRow(vals);
    c.suppliers.forEach((s, i) => {
      const fill = STATUS_FILL[row.cells[s.supplier.id].comparability];
      r.getCell(5 + i * 3).fill = { type: "pattern", pattern: "solid", fgColor: { argb: fill } };
    });
  }
  cmp.addRow([]);
  cmp.addRow(["", "Coverage", "", "", ...c.suppliers.flatMap((s) => [s.coverageLine, s.qualification.status, ""])]);
  cmp.getColumn(2).width = 44;

  const ex = wb.addWorksheet("Exceptions");
  ex.addRow(["Severity", "Supplier", "Line", "Type", "Issue", "Detail"]).font = { bold: true };
  for (const e of c.exceptions) ex.addRow([e.severity, names[e.supplierId], e.rfqLineId ?? "", e.type, e.title, e.detail]);
  ex.getColumn(5).width = 80;
  ex.getColumn(6).width = 80;

  return Buffer.from(await wb.xlsx.writeBuffer());
}
