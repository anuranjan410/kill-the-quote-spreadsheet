// Zenith: three-email thread. (a) informal per-kg quote, (b) Rev 1 xlsx + cert attached,
// (c) clarification: Rev 1 supersedes (a) in full; L08 typo 7.45 -> 74.50.
import ExcelJS from "exceljs";
import path from "node:path";
import { HISTORICAL_CONTRACTS, RFQ_LINES, normalizeZip, supplierDir, writeOut, type PriceTable } from "./common.mjs";
import { certificatePdf } from "./certs.mjs";
import { MIME, perUnit, type LineTruth, type SupplierBuild } from "./truth.mjs";

const FROM = "Sanjay Patil <sanjay@zenithcorr.example>";
const TO = "procurement@kaveri-home.example";
const ID_A = "<CAKz7Q1x9mPq0w2026121210140001@mail.zenithcorr.example>";
const ID_B = "<CAKz7Q1x9mPq0w2026121416400002@mail.zenithcorr.example>";
const ID_C = "<CAKz7Q1x9mPq0w2026121511050003@mail.zenithcorr.example>";
const ID_BUYER_Q = "<20261215093212.KHA.4471@kaveri-home.example>";

/** Quoted-printable encoder for UTF-8 text bodies. */
function qp(text: string): string {
  const bytes = Buffer.from(text.replace(/\r?\n/g, "\r\n"), "utf8");
  let out = "";
  let line = "";
  const push = (s: string) => {
    if (line.length + s.length > 75) {
      out += line + "=\r\n";
      line = "";
    }
    line += s;
  };
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b === 0x0d && bytes[i + 1] === 0x0a) {
      out += line + "\r\n";
      line = "";
      i++;
      continue;
    }
    const printable = (b >= 33 && b <= 126 && b !== 61) || b === 32;
    push(printable ? String.fromCharCode(b) : "=" + b.toString(16).toUpperCase().padStart(2, "0"));
  }
  return out + line;
}
const b64 = (buf: Buffer) => buf.toString("base64").replace(/.{76}/g, "$&\r\n");

function headers(h: Record<string, string>): string {
  return Object.entries(h).map(([k, v]) => `${k}: ${v}`).join("\r\n");
}

const DESC: Record<string, string> = Object.fromEntries(
  RFQ_LINES.map((l) => [l.id, `${l.description}${l.dimsMm ? `, ${l.dimsMm}${/^\d/.test(l.dimsMm) ? " mm" : ""}` : ""}`]),
);

// Mapping rule for "rest same as last year" (email a):
//   per-kg applies to RSC/die-cut cartons, trays, sleeves, telescopic boxes, pallet bin and export cartons;
//   "rest" = partitions, pads, sheets, rolls, fitments, tube mailers.
export const ZENITH_REST = ["L15", "L16", "L17", "L18", "L20", "L21", "L24", "L27", "L28", "L29"];
const PER_KG_A: Record<number, number> = { 3: 58, 5: 52, 7: 49 };

export async function buildZenith(t: PriceTable): Promise<SupplierBuild> {
  const dir = supplierDir("zenith");

  // --- Rev 1 workbook ---
  const wb = new ExcelJS.Workbook();
  wb.creator = "Sanjay Patil";
  wb.company = "Zenith Corrugators";
  wb.created = new Date("2026-12-14T15:55:00+05:30");
  const ws = wb.addWorksheet("Rev 1");
  ws.columns = [{ width: 9 }, { width: 60 }, { width: 8 }, { width: 11 }];
  ws.getCell("A1").value = "ZENITH CORRUGATORS, Shirwal MIDC, Satara — Quotation Rev 1 against RFQ-2026-PKG-014 (14-Dec-2026)";
  ws.getCell("A1").font = { bold: true };
  ws.getRow(3).values = ["Item No", "Description", "Unit", "Rate INR"];
  ws.getRow(3).font = { bold: true };
  const rev1: Record<string, LineTruth> = {};
  RFQ_LINES.forEach((l, i) => {
    const intended = t.zenith[l.id];
    const shown = l.id === "L08" ? 7.45 : intended; // PLANTED typo
    const row = ws.getRow(4 + i);
    row.values = [l.id, DESC[l.id], l.uom === "pcs" ? "Nos" : l.uom === "sets" ? "Set" : l.uom === "rolls" ? "Roll" : "Sheet", shown];
    row.getCell(4).numFmt = "0.00";
    rev1[l.id] = { price: shown, currency: "INR", basis: perUnit(l.uom), priceSource: "explicit", isAlternative: false, notes: l.id === "L08" ? "Typo in Rev 1: 7.45 written; corrected to 74.50 by clarification email of 15-Dec." : null };
  });
  ws.getCell(`A${RFQ_LINES.length + 5}`).value = "Rates ex-GST, GST 5% extra. Freight included FOR Chakan. This Rev 1 supersedes all earlier rates.";
  const cs = wb.addWorksheet("Compliance");
  cs.columns = [{ width: 28 }, { width: 50 }];
  const comp: [string, string][] = [
    ["ISO 9001:2015", "Yes (cert attached) valid to 20-May-2027"],
    ["FSC", "No"],
    ["BCT", "Yes"],
    ["Capacity", "1,50,000 units/month"],
    ["Lead time", "12 days"],
    ["Payment 60 days", "Yes"],
    ["Food-safe inks", "No"],
    ["Plant", "Shirwal"],
  ];
  cs.getRow(1).values = ["Question", "Response"];
  cs.getRow(1).font = { bold: true };
  comp.forEach(([k, v], i) => (cs.getRow(i + 2).values = [k, v]));
  const xlsxBuf = await normalizeZip(Buffer.from(await wb.xlsx.writeBuffer()), "2026-12-14T10:25:00Z");
  const certBuf = await certificatePdf({
    certNumber: "BQC/QMS/24/1170",
    holder: "Zenith Corrugators",
    address: "Plot B-21, Shirwal MIDC, Tal. Khandala, Dist. Satara 412801, India",
    validFrom: "21-May-2024",
    validUntil: "20-May-2027",
    issueDate: "21-May-2024",
  });

  // --- Email a ---
  const bodyA = "Hi team,\n\nrates for your RFQ: ₹58/kg for the 3-ply, ₹52/kg for the 5-ply, 7-ply ₹49/kg, rest same as last year, freight extra. Lead time 12 days, 60 days payment ok. ISO and BCT reports as before.\n\nRegards,\nSanjay\n\n--\nSanjay Patil | Zenith Corrugators | Shirwal MIDC, Satara | +91 98220 41187\n";
  const emlA = [
    headers({
      "Return-Path": "<sanjay@zenithcorr.example>",
      From: FROM,
      To: TO,
      Subject: "RE: RFQ-2026-PKG-014 corrugated boxes",
      Date: "Sat, 12 Dec 2026 10:14:22 +0530",
      "Message-ID": ID_A,
      "In-Reply-To": "<20261207110500.KHA.4402@kaveri-home.example>",
      References: "<20261207110500.KHA.4402@kaveri-home.example>",
      "MIME-Version": "1.0",
      "Content-Type": 'text/plain; charset="UTF-8"',
      "Content-Transfer-Encoding": "quoted-printable",
    }),
    "",
    qp(bodyA),
    "",
  ].join("\r\n");

  // --- Email b ---
  const boundary = "----=_Part_88231_1349927731.1797243600000";
  const bodyB = "Dear Priya,\n\nPlease find attached our revised quotation Rev 1 with per-piece prices for all 30 items. Freight now included FOR Chakan.\n\nRegards,\nSanjay Patil\nZenith Corrugators\n";
  const emlB = [
    headers({
      "Return-Path": "<sanjay@zenithcorr.example>",
      From: FROM,
      To: TO,
      Subject: "Revised quotation Rev 1 - RFQ-2026-PKG-014",
      Date: "Mon, 14 Dec 2026 16:40:05 +0530",
      "Message-ID": ID_B,
      "In-Reply-To": ID_A,
      References: `<20261207110500.KHA.4402@kaveri-home.example> ${ID_A}`,
      "MIME-Version": "1.0",
      "Content-Type": `multipart/mixed; boundary="${boundary}"`,
    }),
    "",
    "This is a multi-part message in MIME format.",
    "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: quoted-printable",
    "",
    qp(bodyB),
    "",
    `--${boundary}`,
    `Content-Type: ${MIME.xlsx}; name="Zenith_Quotation_Rev1.xlsx"`,
    "Content-Transfer-Encoding: base64",
    'Content-Disposition: attachment; filename="Zenith_Quotation_Rev1.xlsx"',
    "",
    b64(xlsxBuf),
    "",
    `--${boundary}`,
    'Content-Type: application/pdf; name="Zenith_ISO9001_Certificate.pdf"',
    "Content-Transfer-Encoding: base64",
    'Content-Disposition: attachment; filename="Zenith_ISO9001_Certificate.pdf"',
    "",
    b64(certBuf),
    "",
    `--${boundary}--`,
    "",
  ].join("\r\n");

  // --- Email c ---
  const bodyC =
    "Dear Priya,\n\nconfirming that Rev 1 supersedes our email of 12 Dec in full. Also please note a typo in Rev 1: item L08 (650x500x450 5-ply) should read ₹74.50 per piece, not ₹7.45.\n\nRegards,\nSanjay\n\n" +
    "On Tue, 15 Dec 2026 at 09:32, Priya Nair <procurement@kaveri-home.example> wrote:\n" +
    "> Could you confirm whether Rev 1 replaces your email of 12 Dec, and check the L08 rate?\n";
  const emlC = [
    headers({
      "Return-Path": "<sanjay@zenithcorr.example>",
      From: FROM,
      To: TO,
      Subject: "RE: Revised quotation Rev 1 - RFQ-2026-PKG-014",
      Date: "Tue, 15 Dec 2026 11:05:41 +0530",
      "Message-ID": ID_C,
      "In-Reply-To": ID_BUYER_Q,
      References: `${ID_A} ${ID_B} ${ID_BUYER_Q}`,
      "MIME-Version": "1.0",
      "Content-Type": 'text/plain; charset="UTF-8"',
      "Content-Transfer-Encoding": "quoted-printable",
    }),
    "",
    qp(bodyC),
    "",
  ].join("\r\n");

  const nA = "01_Zenith_quote_email.eml", nB = "02_Zenith_revised_quote.eml", nC = "03_Zenith_clarification.eml";
  writeOut(path.join(dir, nA), emlA);
  writeOut(path.join(dir, nB), emlB);
  writeOut(path.join(dir, nC), emlC);

  // --- Truth ---
  const hist = HISTORICAL_CONTRACTS.zenith.rates;
  const linesA: Record<string, LineTruth> = {};
  for (const l of RFQ_LINES) {
    if (ZENITH_REST.includes(l.id)) {
      linesA[l.id] = {
        price: hist[l.id], currency: "INR", basis: perUnit(l.uom), priceSource: "historical_reference", isAlternative: false,
        notes: `AMBIGUOUS: covered by "rest same as last year" under mapping rule (rest = partitions, pads, sheets, rolls, fitments, tube mailers); value from buyer's historical contract ${HISTORICAL_CONTRACTS.zenith.contractRef}.`,
      };
    } else {
      const kg = PER_KG_A[l.ply];
      const ambiguous = ["L23", "L19", "L22", "L25"].includes(l.id);
      linesA[l.id] = {
        price: kg, currency: "INR", basis: { per: 1, unit: "kg", bundleSize: null }, priceSource: "explicit", isAlternative: false,
        notes: `Per-kg rate for ${l.ply}-ply; per-unit equivalent at RFQ spec weight ${l.weightKgPerUnit} kg = ${(kg * l.weightKgPerUnit).toFixed(2)} (weight needs supplier confirmation).${ambiguous ? " AMBIGUOUS: could arguably fall under 'rest same as last year'; mapping rule assigns it to per-kg." : ""}${l.id === "L09" || l.id === "L25" || l.id === "L30" ? " Per-kg rate does not state print/coating adders." : ""}`,
      };
    }
  }
  const termsA = { freight: "extra", discounts: [], paymentTermsDays: 60, validityDays: null, leadTimeDays: 12, gst: null };
  const answersA = { Q1: "Yes — 'ISO ... as before' (no certificate attached)", Q2: "Not stated", Q3: "Yes — 'BCT reports as before'", Q4: "Not stated", Q5: "12", Q6: "Yes (60 days payment ok)", Q7: "Not stated", Q8: "Not stated" };
  const termsB = { freight: "included (FOR Chakan)", discounts: [], paymentTermsDays: 60, validityDays: null, leadTimeDays: 12, gst: "5% extra" };
  const answersB = { Q1: "Yes — certificate attached, valid to 20-May-2027", Q2: "No", Q3: "Yes", Q4: "150000", Q5: "12", Q6: "Yes", Q7: "No", Q8: "Shirwal" };
  const cert = { type: "ISO 9001:2015", certNumber: "BQC/QMS/24/1170", holder: "Zenith Corrugators", validFrom: "2024-05-21", validUntil: "2027-05-20", validOnRfqClose: true };

  const final: Record<string, any> = {};
  for (const l of RFQ_LINES) {
    final[l.id] = { ...rev1[l.id], price: t.zenith[l.id], inrPerRfqUnit: t.zenith[l.id], notes: l.id === "L08" ? "Rev 1 showed 7.45; corrected to 74.50 by clarification (15-Dec)." : "From Rev 1 (supersedes email of 12-Dec in full)." };
  }
  return {
    manifest: [
      { supplierId: "zenith", filename: nA, mime: MIME.eml, receivedAt: "2026-12-12T10:14:22+05:30" },
      { supplierId: "zenith", filename: nB, mime: MIME.eml, receivedAt: "2026-12-14T16:40:05+05:30" },
      { supplierId: "zenith", filename: nC, mime: MIME.eml, receivedAt: "2026-12-15T11:05:41+05:30" },
    ],
    truth: {
      supplierId: "zenith",
      name: "Zenith Corrugators",
      documents: [
        { filename: nA, parent: null, kind: "quote", supersedes: null, lines: linesA, terms: termsA, answers: answersA, certificates: [] },
        { filename: nB, parent: null, kind: "cover_email", supersedes: nA, lines: null, terms: termsB, answers: null, certificates: [] },
        { filename: "Zenith_Quotation_Rev1.xlsx", parent: nB, kind: "revision", supersedes: nA, lines: rev1, terms: termsB, answers: answersB, certificates: [{ ...cert, certNumber: null, validFrom: null, source: "claimed in Compliance sheet" }] },
        { filename: "Zenith_ISO9001_Certificate.pdf", parent: nB, kind: "certificate", supersedes: null, lines: null, terms: null, answers: null, certificates: [{ ...cert, source: "certificate PDF attached to email b" }] },
        {
          filename: nC, parent: null, kind: "clarification", supersedes: nA, terms: null, answers: null, certificates: [],
          lines: Object.fromEntries(RFQ_LINES.map((l) => [l.id, l.id === "L08" ? { price: 74.5, currency: "INR", basis: perUnit("pcs"), priceSource: "explicit", isAlternative: false, notes: "Correction of Rev 1 typo (7.45 -> 74.50)." } : null])) as Record<string, LineTruth | null>,
        },
      ],
      final,
      finalTerms: termsB,
      finalAnswers: answersB,
      planted: [
        "Email a: informal per-kg prices (58/52/49 per kg by ply), 'rest same as last year' (needs buyer's historical contract), freight extra.",
        `Email a mapping rule: per-kg applies to RSC/die-cut cartons, trays, sleeves, telescopic, pallet bin and export cartons; 'rest' = ${ZENITH_REST.join(", ")} (partitions, pads, rolls, fitments, tube mailers, sheets).`,
        "Email b: Rev 1 xlsx supersedes email a; freight now included FOR Chakan; ISO cert attached inside the email (not a separate inbox file).",
        "Rev 1 typo: L08 shown as 7.45; intended 74.50 (corrected in email c).",
        "Email c: explicit statement that Rev 1 supersedes the 12-Dec email in full + L08 correction; contains quoted buyer question.",
      ],
    },
  };
}
