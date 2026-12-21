import * as XLSX from "xlsx";
import { evaluateFormula, valuesDiffer } from "./formula";
import type { FormulaMismatch, LocatorUnit, ParsedDocument } from "./types";

export function parseXlsx(bytes: Buffer): ParsedDocument {
  const wb = XLSX.read(bytes, { type: "buffer", cellFormula: true, cellNF: false, cellDates: true });
  const units: LocatorUnit[] = [];
  const mismatches: FormulaMismatch[] = [];
  const out: string[] = [];

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    if (!ws["!ref"]) continue;
    const range = XLSX.utils.decode_range(ws["!ref"]);
    out.push(`=== Sheet "${sheetName}" ===`);
    const num = (ref: string): number | null => {
      const c = ws[ref];
      if (!c) return null;
      if (typeof c.v === "number") return c.v;
      const n = parseFloat(String(c.v).replace(/[,₹\s]/g, ""));
      return Number.isFinite(n) ? n : null;
    };
    for (let r = range.s.r; r <= range.e.r; r++) {
      const cells: string[] = [];
      for (let c = range.s.c; c <= range.e.c; c++) {
        const ref = XLSX.utils.encode_cell({ r, c });
        const cell = ws[ref];
        if (!cell || cell.v === undefined || cell.v === null || cell.v === "") continue;
        const text = cell.w ?? String(cell.v);
        const unit: LocatorUnit = { locator: `${sheetName}!${ref}`, text };
        if (cell.f) {
          unit.formula = "=" + cell.f;
          if (typeof cell.v === "number") {
            const cached = cell.v;
            const computed = evaluateFormula(cell.f, num);
            unit.cached = cached;
            unit.computed = computed;
            if (computed !== null && valuesDiffer(cached, computed)) {
              mismatches.push({ locator: unit.locator, sheet: sheetName, row: r + 1, formula: "=" + cell.f, cached, computed });
            }
          }
        }
        units.push(unit);
        cells.push(`${ref}=${JSON.stringify(text)}${cell.f ? ` (formula =${cell.f})` : ""}`);
      }
      if (cells.length) out.push(`Row ${r + 1}: ${cells.join(" | ")}`);
    }
  }
  return { format: "xlsx", text: out.join("\n"), units, formulaMismatches: mismatches, attachments: [], meta: { sheets: wb.SheetNames.join(", ") } };
}
