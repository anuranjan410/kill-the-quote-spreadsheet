// Northstar: own-layout XLSX with letterhead, rows grouped by ply, per-100 basis on L05-L08,
// and a stale cached formula result on L05.
import ExcelJS from "exceljs";
import path from "node:path";
import { RFQ_LINES, normalizeZip, supplierDir, writeOut, type PriceTable, lineById, uomSingular } from "./common.mjs";
import { certificatePdf } from "./certs.mjs";
import { MIME, perUnit, type LineTruth, type SupplierBuild } from "./truth.mjs";

const DESC: Record<string, string> = {
  L01: "Brown box 3 ply 300x200x150 mm",
  L02: "Brown box 3 ply 350x250x200 mm",
  L03: "Brown box 3 ply 400x300x250 mm (18 BF)",
  L04: "Brown box 3 ply 450x350x300 mm C-flute (18 BF)",
  L05: "Brown box 5 ply 500x400x300 mm",
  L06: "Brown box 5 ply 550x450x350 mm",
  L07: "Brown box 5 ply 600x400x400 mm (22 BF)",
  L08: "Brown box 5 ply 650x500x450 mm (22 BF)",
  L09: "5 ply box 2 col. flexo printed 450x350x350 mm",
  L10: "5 ply die cut tray 400x300x80 mm",
  L11: "Mailer box 3 ply E-flute die cut 250x180x60 mm",
  L12: "Mailer box 3 ply E-flute die cut 320x240x80 mm",
  L13: "Heavy duty box 7 ply 800x600x500 mm",
  L14: "Heavy duty box 7 ply 1000x700x600 mm",
  L15: "Partition 12 cell, 3 ply (for 400x300 box)",
  L16: "Partition 24 cell, 3 ply (for 500x400 box)",
  L17: "Layer pad 3 ply 1200x1000 mm",
  L18: "Layer pad 5 ply 800x600 mm",
  L19: "Sleeve 5 ply open ended 600x400x500 mm",
  L20: "SF corrugated roll 1000 mm x 50 m",
  L21: "SF corrugated roll 1200 mm x 50 m",
  L22: "Telescopic box 5 ply (base + lid) 500x500x300 mm",
  L23: "Pallet bin 7 ply 1100x900x800 mm (28 BF)",
  L24: "Inner fitment die cut 3 ply (for 400x300x250 box)",
  L25: "SRP tray 3 ply 4 col. printed 380x280x120 mm",
  L26: "Box 5 ply with hand holes 450x300x300 mm",
  L27: "Tube mailer 3 ply 1000x80x80 mm",
  L28: "Board sheet 3 ply 1200x1000 mm",
  L29: "Board sheet 5 ply 1200x1000 mm",
  L30: "Export box 7 ply MR coated 700x500x500 mm",
};
const PER100 = ["L05", "L06", "L07", "L08"];

export async function buildNorthstar(t: PriceTable): Promise<SupplierBuild> {
  const dir = supplierDir("northstar");
  const wb = new ExcelJS.Workbook();
  wb.creator = "R. Deshmukh";
  wb.company = "Northstar Packaging Industries";
  wb.created = new Date("2026-12-12T17:20:00+05:30");
  wb.modified = new Date("2026-12-13T09:05:00+05:30");
  const ws = wb.addWorksheet("Quotation");
  ws.columns = [{ width: 6 }, { width: 13 }, { width: 46 }, { width: 7 }, { width: 11 }, { width: 13 }, { width: 11 }, { width: 8 }];

  ws.mergeCells("A1:H1");
  ws.getCell("A1").value = "NORTHSTAR PACKAGING INDUSTRIES";
  ws.getCell("A1").font = { bold: true, size: 16, color: { argb: "FF0B3D6B" } };
  ws.mergeCells("A2:H2");
  ws.getCell("A2").value = "Plot J-112, Bhosari MIDC, Pune 411026  |  Tel 020-2712 4480  |  sales@northstar-pack.example  |  GSTIN 27AAXFN4417K1Z3";
  ws.getCell("A2").font = { size: 9, color: { argb: "FF555555" } };
  ws.mergeCells("A3:H3");
  ws.getCell("A3").value = "QUOTATION  —  Ref: NSPI/Q/26-27/0417   Date: 12-12-2026";
  ws.getCell("A3").font = { bold: true, size: 11 };
  ws.mergeCells("A4:H4");
  ws.getCell("A4").value = "To: Kaveri Home Appliances Pvt Ltd, Chakan MIDC, Pune  —  Kind Attn: Ms. Priya (Procurement)  —  Your enquiry dt. 07-12-2026";
  ws.getCell("A4").font = { size: 10 };
  ws.mergeCells("A5:H5");
  ws.getCell("A5").value = "We are pleased to quote our best rates for corrugated boxes as below:";
  ws.getCell("A5").font = { italic: true, size: 10 };

  const hdr = ws.getRow(7);
  hdr.values = ["S.No", "Item Code", "Description", "Ply", "Rate (₹)", "Rate Basis", "Per Pc (₹)", "MOQ"];
  hdr.font = { bold: true, color: { argb: "FFFFFFFF" } };
  hdr.eachCell((c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0B3D6B" } };
    c.border = { top: { style: "thin" }, bottom: { style: "thin" }, left: { style: "thin" }, right: { style: "thin" } };
    c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  });

  // Group by ply (rolls are 2-ply single-face; Northstar lists them last under "SF").
  const plyOf = (id: string) => (["L20", "L21"].includes(id) ? 2 : lineById(id).ply);
  const order = [...RFQ_LINES].map((l) => l.id).sort((a, b) => {
    const pa = plyOf(a) === 2 ? 9 : plyOf(a), pb = plyOf(b) === 2 ? 9 : plyOf(b);
    return pa - pb || a.localeCompare(b);
  });
  const codeCounter: Record<string, number> = {};
  const lines: Record<string, LineTruth> = {};
  let r = 8;
  order.forEach((id, i) => {
    const line = lineById(id);
    const ply = plyOf(id);
    const prefix = ply === 2 ? "NS-SF" : `NS-${ply}P`;
    codeCounter[prefix] = (codeCounter[prefix] ?? 0) + 1;
    const code = `${prefix}-${String(codeCounter[prefix] * 3 + 3).padStart(3, "0")}`;
    const unitPrice = t.northstar[id];
    const isPer100 = PER100.includes(id);
    const rate = isPer100 ? (id === "L05" ? 4300 : Math.round(unitPrice * 100)) : unitPrice;
    const basisText = isPer100 ? "per 100 pcs" : `per ${uomSingular[line.uom]}`;
    const row = ws.getRow(r);
    row.getCell(1).value = i + 1;
    row.getCell(2).value = code;
    row.getCell(3).value = DESC[id];
    row.getCell(4).value = ply === 2 ? "2 (SF)" : ply;
    row.getCell(5).value = rate;
    row.getCell(5).numFmt = isPer100 ? "#,##0" : "#,##0.00";
    row.getCell(6).value = basisText;
    if (isPer100) {
      const cached = id === "L05" ? 4.3 : rate / 100; // PLANTED stale cache on L05
      row.getCell(7).value = { formula: `E${r}/100`, result: cached };
    } else {
      row.getCell(7).value = { formula: `E${r}`, result: rate };
    }
    row.getCell(7).numFmt = "#,##0.00";
    row.getCell(8).value = 1000;
    row.eachCell({ includeEmpty: true }, (c) => {
      c.border = { top: { style: "thin" }, bottom: { style: "thin" }, left: { style: "thin" }, right: { style: "thin" } };
    });
    lines[id] = {
      price: rate,
      currency: "INR",
      basis: isPer100 ? { per: 100, unit: "pcs", bundleSize: null } : perUnit(line.uom),
      priceSource: "explicit",
      isAlternative: false,
      notes:
        id === "L05"
          ? `Row ${r}: Rate 4300 per 100 pcs; Per Pc formula =E${r}/100 has a stale cached value 4.30 (correct 43.00).`
          : isPer100
            ? `Quoted per 100 pcs (= ${(rate / 100).toFixed(2)} per pc).`
            : null,
    };
    r++;
  });
  const fr = r + 1;
  ws.getCell(`A${fr}`).value = "Rates are ex-GST. GST @ 5% extra. Freight included up to your Chakan plant. See sheet 'Terms & Compliance'.";
  ws.getCell(`A${fr}`).font = { italic: true, size: 9 };
  ws.getCell(`A${fr + 2}`).value = "For Northstar Packaging Industries";
  ws.getCell(`A${fr + 3}`).value = "R. Deshmukh, Sales Manager";

  const ts = wb.addWorksheet("Terms & Compliance");
  ts.columns = [{ width: 30 }, { width: 70 }];
  const termRows: [string, string][] = [
    ["Freight", "Included, FOR Chakan"],
    ["Payment", "60 days accepted"],
    ["Validity", "90 days"],
    ["Lead time", "14 days"],
    ["GST", "5% extra"],
    ["ISO 9001:2015", "Yes, Cert NS-QMS-2291 valid till 14-Aug-2027 (copy attached)"],
    ["FSC", "No"],
    ["BCT/ECT reports", "Yes, with every batch"],
    ["Monthly capacity", "1,20,000 units"],
    ["Food-safe inks", "Yes"],
    ["Plant", "Bhosari MIDC, Pune"],
  ];
  ts.getRow(1).values = ["Term / Question", "Northstar response"];
  ts.getRow(1).font = { bold: true };
  termRows.forEach(([k, v], i) => (ts.getRow(i + 2).values = [k, v]));

  const xlsxName = "Northstar_Quotation_KHA-Dec26.xlsx";
  writeOut(path.join(dir, xlsxName), await normalizeZip(Buffer.from(await wb.xlsx.writeBuffer()), "2026-12-13T03:35:00Z"));

  const certName = "Northstar_ISO9001_Certificate.pdf";
  writeOut(
    path.join(dir, certName),
    await certificatePdf({
      certNumber: "NS-QMS-2291",
      holder: "Northstar Packaging Industries",
      address: "Plot J-112, Bhosari MIDC, Pune 411026, Maharashtra, India",
      validFrom: "15-Aug-2024",
      validUntil: "14-Aug-2027",
      issueDate: "15-Aug-2024",
    }),
  );

  const terms = { freight: "included (FOR Chakan)", discounts: [], paymentTermsDays: 60, validityDays: 90, leadTimeDays: 14, gst: "5% extra" };
  const answers = {
    Q1: "Yes — ISO 9001:2015, cert NS-QMS-2291, valid till 14-Aug-2027 (copy attached)",
    Q2: "No",
    Q3: "Yes, with every batch",
    Q4: "120000",
    Q5: "14",
    Q6: "Yes (60 days accepted)",
    Q7: "Yes",
    Q8: "Bhosari MIDC, Pune",
  };
  const cert = { type: "ISO 9001:2015", certNumber: "NS-QMS-2291", holder: "Northstar Packaging Industries", validFrom: "2024-08-15", validUntil: "2027-08-14", validOnRfqClose: true };
  const final: Record<string, any> = {};
  for (const l of RFQ_LINES) {
    final[l.id] = { ...lines[l.id], inrPerRfqUnit: t.northstar[l.id], notes: l.id === "L05" ? "Intended: 4300 per 100 pcs = 43.00 per pc (ignore stale cached 4.30)." : lines[l.id].notes };
  }
  return {
    manifest: [
      { supplierId: "northstar", filename: xlsxName, mime: MIME.xlsx, receivedAt: "2026-12-13T09:12:00+05:30" },
      { supplierId: "northstar", filename: certName, mime: MIME.pdf, receivedAt: "2026-12-13T09:12:00+05:30" },
    ],
    truth: {
      supplierId: "northstar",
      name: "Northstar Packaging Industries",
      documents: [
        { filename: xlsxName, parent: null, kind: "quote", supersedes: null, lines, terms, answers, certificates: [{ ...cert, source: "claimed in 'Terms & Compliance' sheet" }] },
        { filename: certName, parent: null, kind: "certificate", supersedes: null, lines: null, terms: null, answers: null, certificates: [{ ...cert, source: "certificate PDF" }] },
      ],
      final,
      finalTerms: terms,
      finalAnswers: answers,
      planted: [
        "Own layout with letterhead rows 1-5; table header on row 7; rows grouped by ply, not RFQ order; no RFQ line ids (map via description/size).",
        "L05-L08 quoted per 100 pcs; all other lines per unit.",
        "L05 'Per Pc' formula E?/100 has stale cached result 4.30; Rate 4300 per 100 => 43.00 per pc.",
      ],
    },
  };
}
