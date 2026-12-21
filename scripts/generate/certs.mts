// Simple ISO 9001 certificate PDFs (pdfkit).
import PDFDocument from "pdfkit";

export interface CertSpec {
  certNumber: string;
  holder: string;
  address: string;
  validFrom: string; // display, e.g. 15-Aug-2024
  validUntil: string; // display
  issueDate: string;
}

export function certificatePdf(c: CertSpec): Promise<Buffer> {
  return new Promise((resolve) => {
    const doc = new PDFDocument({
      size: "A4",
      layout: "landscape",
      margin: 50,
      info: { Title: `ISO 9001:2015 Certificate ${c.certNumber}`, Author: "Bureau QualCert (fictional)", Creator: "QC Cert Issue System", Producer: "QC Cert Issue System", CreationDate: new Date("2024-08-15T10:00:00+05:30") },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (b: Buffer) => chunks.push(b));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    const W = doc.page.width, H = doc.page.height;
    doc.lineWidth(3).strokeColor("#1f3a68").rect(25, 25, W - 50, H - 50).stroke();
    doc.lineWidth(1).strokeColor("#b08d3c").rect(33, 33, W - 66, H - 66).stroke();
    doc.fillColor("#1f3a68").font("Helvetica-Bold").fontSize(15).text("BUREAU QUALCERT (fictional)", 0, 60, { align: "center", width: W });
    doc.font("Helvetica").fontSize(9).fillColor("#555").text("Accredited Certification Body  |  Reg. Office: Andheri (E), Mumbai 400069", 0, 80, { align: "center", width: W });
    doc.font("Helvetica-Bold").fontSize(30).fillColor("#1f3a68").text("CERTIFICATE", 0, 120, { align: "center", width: W });
    doc.font("Helvetica").fontSize(12).fillColor("#222").text("This is to certify that the Quality Management System of", 0, 170, { align: "center", width: W });
    doc.font("Helvetica-Bold").fontSize(20).text(c.holder, 0, 195, { align: "center", width: W });
    doc.font("Helvetica").fontSize(11).text(c.address, 0, 225, { align: "center", width: W });
    doc.fontSize(12).text("has been assessed and found to conform to the requirements of", 0, 260, { align: "center", width: W });
    doc.font("Helvetica-Bold").fontSize(22).text("ISO 9001:2015", 0, 282, { align: "center", width: W });
    doc.font("Helvetica").fontSize(12).text("for the following scope:", 0, 315, { align: "center", width: W });
    doc.font("Helvetica-Oblique").fontSize(13).text("Manufacture of corrugated boxes", 0, 335, { align: "center", width: W });
    const y = 385;
    doc.font("Helvetica").fontSize(11).fillColor("#222");
    const rows: [string, string][] = [
      ["Certificate No.", c.certNumber],
      ["Date of Issue", c.issueDate],
      ["Valid From", c.validFrom],
      ["Valid Until", c.validUntil],
    ];
    rows.forEach(([k, v], i) => {
      doc.font("Helvetica").text(k + ":", 300, y + i * 18, { width: 120 });
      doc.font("Helvetica-Bold").text(v, 430, y + i * 18, { width: 200 });
    });
    doc.font("Helvetica").fontSize(8).fillColor("#666").text(
      "Validity of this certificate is subject to satisfactory surveillance audits. The current status of this certificate can be verified with the certification body.",
      80, H - 95, { width: W - 160, align: "center" },
    );
    doc.moveTo(W - 260, H - 125).lineTo(W - 90, H - 125).strokeColor("#333").lineWidth(0.7).stroke();
    doc.fontSize(9).fillColor("#333").text("Authorised Signatory", W - 260, H - 120, { width: 170, align: "center" });
    doc.circle(140, H - 140, 38).lineWidth(2).strokeColor("#b08d3c").stroke();
    doc.fontSize(8).fillColor("#b08d3c").text("BQC\nCERTIFIED\nQMS", 102, H - 155, { width: 76, align: "center" });
    doc.end();
  });
}
