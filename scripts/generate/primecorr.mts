// PrimeCorr: 2-page PDF quotation, cheapest rates, conditional discount + freight + stale GST
// hidden in small-print footnotes, expired ISO certificate.
import PDFDocument from "pdfkit";
import path from "node:path";
import { RFQ_LINES, supplierDir, writeOut, type PriceTable, uomSingular } from "./common.mjs";
import { certificatePdf } from "./certs.mjs";
import { MIME, perUnit, type LineTruth, type SupplierBuild } from "./truth.mjs";

// Standard PDF fonts have no rupee glyph; Indian vendors commonly print "Rs." in PDFs.
function size(l: (typeof RFQ_LINES)[number]): string {
  if (l.id === "L20") return "1000 mm x 50 m";
  if (l.id === "L21") return "1200 mm x 50 m";
  return l.dimsMm ?? "";
}

function quotationPdf(t: PriceTable): Promise<Buffer> {
  return new Promise((resolve) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 40,
      info: { Title: "Quotation PC-Q-8812", Author: "PrimeCorr Containers Pvt Ltd", Creator: "Tally.ERP 9", Producer: "PrimeCorr Docs", CreationDate: new Date("2026-12-13T11:30:00+05:30") },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (b: Buffer) => chunks.push(b));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    const W = doc.page.width;

    // Letterhead with a simple logo mark.
    doc.save();
    doc.polygon([40, 40], [70, 40], [85, 58], [70, 76], [40, 76], [55, 58]).fill("#c0392b");
    doc.polygon([62, 40], [80, 40], [95, 58], [80, 76], [62, 76], [77, 58]).fill("#e67e22");
    doc.restore();
    doc.fillColor("#1b2631").font("Helvetica-Bold").fontSize(18).text("PrimeCorr Containers Pvt Ltd", 105, 42);
    doc.font("Helvetica").fontSize(8.5).fillColor("#555")
      .text("Survey No. 214/2, Kachigam Industrial Area, Daman 396210  |  +91 260 225 1187  |  quotes@primecorr.example  |  GSTIN 26AAKCP6619R1ZB", 105, 64, { width: W - 145 });
    doc.moveTo(40, 86).lineTo(W - 40, 86).lineWidth(1.5).strokeColor("#c0392b").stroke();

    doc.fillColor("#000").font("Helvetica-Bold").fontSize(13).text("QUOTATION", 40, 98, { width: W - 80, align: "center" });
    doc.font("Helvetica").fontSize(9.5);
    doc.text("Quotation No: PC-Q-8812", 40, 120);
    doc.text("Date: 13-Dec-2026", 40, 133);
    doc.text("Your Ref: RFQ-2026-PKG-014 dt. 07-Dec-2026", 40, 146);
    doc.text("To: Kaveri Home Appliances Pvt Ltd, Chakan MIDC, Pune 410501", 300, 120, { width: W - 340 });
    doc.text("Kind Attn: Procurement, Kaveri Home Appliances", 300, 146, { width: W - 340 });
    doc.text("Dear Sir/Madam, with reference to your enquiry we are pleased to submit our lowest rates as under.", 40, 166);

    const cols = [
      { h: "Your Item", w: 40, a: "center" },
      { h: "Description", w: 190, a: "left" },
      { h: "Size (mm)", w: 92, a: "left" },
      { h: "Ply", w: 30, a: "center" },
      { h: "Unit", w: 40, a: "center" },
      { h: "Qty", w: 55, a: "right" },
      { h: "Rate (Rs.)", w: 68, a: "right" },
    ] as const;
    let y = 186;
    const rowH = 17;
    const drawRow = (vals: string[], bold: boolean, fill?: string) => {
      let x = 40;
      if (fill) doc.rect(40, y, cols.reduce((s, c) => s + c.w, 0), rowH).fill(fill);
      doc.fillColor("#000").font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(8.3);
      cols.forEach((c, i) => {
        doc.text(vals[i], x + 3, y + 5, { width: c.w - 6, align: c.a as "left" | "center" | "right", lineBreak: false });
        x += c.w;
      });
      doc.rect(40, y, cols.reduce((s, c) => s + c.w, 0), rowH).lineWidth(0.4).strokeColor("#999").stroke();
      y += rowH;
    };
    drawRow(cols.map((c) => c.h), true, "#f2d7d5");
    RFQ_LINES.forEach((l, i) => {
      const p = t.primecorr[l.id];
      drawRow(
        [String(i + 1), l.description, size(l), String(l.ply), `Rs./${uomSingular[l.uom]}`, l.qty.toLocaleString("en-IN"), `${p.toFixed(2)} * **`],
        false,
        i % 2 ? "#fbfbfb" : undefined,
      );
    });
    doc.font("Helvetica").fontSize(8.5).fillColor("#333").text("Rates are per unit as indicated, ex-GST. Continued on next page.", 40, y + 8);

    doc.addPage();
    doc.fillColor("#000").font("Helvetica-Bold").fontSize(11).text("Commercial terms", 40, 50);
    doc.font("Helvetica").fontSize(9.5)
      .text("Validity: 90 days from date of quotation.", 40, 68)
      .text("Delivery: Lead time 10 days from receipt of PO.", 40, 82)
      .text("Payment: 60 days from invoice date accepted.", 40, 96);

    doc.font("Helvetica-Bold").fontSize(11).text("Compliance", 40, 125);
    const comp: [string, string][] = [
      ["ISO 9001:2015", "Yes (certificate enclosed)"],
      ["FSC", "Yes"],
      ["BCT/ECT reports", "Yes"],
      ["Monthly capacity", "2,00,000 units"],
      ["Lead time", "10 days"],
      ["Payment terms", "60 days accepted"],
      ["Food-safe inks", "Yes"],
      ["Plant", "Daman"],
    ];
    comp.forEach(([k, v], i) => {
      doc.font("Helvetica").fontSize(9.5).text(`${k} — ${v}`, 50, 143 + i * 14);
    });
    doc.text("We look forward to your valued order.", 40, 270);
    doc.text("For PrimeCorr Containers Pvt Ltd", 40, 300);
    doc.text("S. Iyer, Manager - Sales", 40, 340);

    // Footnotes, small font at the very bottom of the last page.
    const fy = doc.page.height - 95;
    doc.moveTo(40, fy - 6).lineTo(220, fy - 6).lineWidth(0.4).strokeColor("#888").stroke();
    doc.font("Helvetica").fontSize(6.3).fillColor("#444");
    doc.text("* Special discount of 2% on total order value exceeding Rs. 10,00,000 (ex-GST), applicable only on PO for the full quoted quantity.", 40, fy, { width: W - 80 });
    doc.text("** Freight extra at actuals, ex-works Daman.", 40, fy + 10, { width: W - 80 });
    doc.text("GST @ 12% extra as applicable.", 40, fy + 20, { width: W - 80 });
    doc.text("Subject to Daman jurisdiction. E. & O.E.", 40, fy + 30, { width: W - 80 });
    doc.end();
  });
}

export async function buildPrimecorr(t: PriceTable): Promise<SupplierBuild> {
  const dir = supplierDir("primecorr");
  const qName = "PrimeCorr_Quotation_PC-Q-8812.pdf";
  writeOut(path.join(dir, qName), await quotationPdf(t));
  const certName = "PrimeCorr_ISO9001_Certificate.pdf";
  writeOut(
    path.join(dir, certName),
    await certificatePdf({
      certNumber: "BQC/QMS/23/4471",
      holder: "PrimeCorr Containers Pvt Ltd",
      address: "Survey No. 214/2, Kachigam Industrial Area, Daman 396210, India",
      validFrom: "01-Nov-2023",
      validUntil: "31-Oct-2026",
      issueDate: "01-Nov-2023",
    }),
  );
  const lines: Record<string, LineTruth> = {};
  for (const l of RFQ_LINES)
    lines[l.id] = { price: t.primecorr[l.id], currency: "INR", basis: perUnit(l.uom), priceSource: "explicit", isAlternative: false, notes: "Rate marked * and ** (footnotes: conditional 2% discount; freight extra)." };
  const terms = {
    freight: "extra at actuals, ex-works Daman (footnote **)",
    discounts: [{ pct: 2, condition: "Total order value exceeding Rs. 10,00,000 ex-GST, only on PO for the full quoted quantity (footnote *)" }],
    paymentTermsDays: 60,
    validityDays: 90,
    leadTimeDays: 10,
    gst: "GST @ 12% extra as applicable (stale; correct rate for HSN 4819 is 5%)",
  };
  const answers = {
    Q1: "Yes (certificate enclosed) — but enclosed certificate expired 31-Oct-2026, before RFQ close 16-Dec-2026",
    Q2: "Yes",
    Q3: "Yes",
    Q4: "200000",
    Q5: "10",
    Q6: "Yes (60 days accepted)",
    Q7: "Yes",
    Q8: "Daman",
  };
  const cert = { type: "ISO 9001:2015", certNumber: "BQC/QMS/23/4471", holder: "PrimeCorr Containers Pvt Ltd", validFrom: "2023-11-01", validUntil: "2026-10-31", validOnRfqClose: false };
  const final: Record<string, any> = {};
  for (const l of RFQ_LINES) final[l.id] = { ...lines[l.id], inrPerRfqUnit: t.primecorr[l.id] };
  return {
    manifest: [
      { supplierId: "primecorr", filename: qName, mime: MIME.pdf, receivedAt: "2026-12-13T12:02:00+05:30" },
      { supplierId: "primecorr", filename: certName, mime: MIME.pdf, receivedAt: "2026-12-13T12:02:00+05:30" },
    ],
    truth: {
      supplierId: "primecorr",
      name: "PrimeCorr Containers Pvt Ltd",
      documents: [
        { filename: qName, parent: null, kind: "quote", supersedes: null, lines, terms, answers, certificates: [{ ...cert, validUntil: null, validFrom: null, certNumber: null, validOnRfqClose: null, source: "claimed in Compliance block (no details)" }] },
        { filename: certName, parent: null, kind: "certificate", supersedes: null, lines: null, terms: null, answers: null, certificates: [{ ...cert, source: "certificate PDF" }] },
      ],
      final,
      finalTerms: terms,
      finalAnswers: answers,
      planted: [
        "Cheapest headline rates (factor 0.92) but freight extra at actuals ex-works Daman, only in small-print footnote **.",
        "2% discount conditional on order > Rs. 10,00,000 AND PO for full quoted quantity (footnote *); must not be applied unconditionally.",
        "GST stated as 12% (stale; correct is 5%). Comparison is ex-GST so it should not change ranking, only be flagged.",
        "ISO 9001 certificate expired 31-Oct-2026, before RFQ close 16-Dec-2026 => Q1 mandatory rule fails / needs review despite 'Yes'.",
        "Rupee printed as 'Rs.' in the PDF (standard PDF fonts lack the rupee glyph).",
      ],
    },
  };
}
