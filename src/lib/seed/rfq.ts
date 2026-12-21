import type { Question, Rfq, RfqLine } from "../domain/types";

// SYNTHETIC. Fictional buyer, fictional event. Weights are RFQ spec weights per unit,
// used only for per-kg -> per-unit conversion (flagged for supplier confirmation).
const L = (
  id: string,
  description: string,
  ply: 3 | 5 | 7,
  board: string,
  weightKgPerUnit: number,
  qty: number,
  uom: RfqLine["uom"] = "pcs",
  dimsMm?: string,
): RfqLine => ({ id, description, ply, board, weightKgPerUnit, qty, uom, dimsMm });

export const RFQ_LINES: RfqLine[] = [
  L("L01", "3-ply RSC carton, plain brown", 3, "150/120/150 GSM, 16 BF, B-flute", 0.18, 20000, "pcs", "300x200x150"),
  L("L02", "3-ply RSC carton, plain brown", 3, "150/120/150 GSM, 16 BF, B-flute", 0.25, 15000, "pcs", "350x250x200"),
  L("L03", "3-ply RSC carton, plain brown", 3, "180/120/180 GSM, 18 BF, B-flute", 0.34, 12000, "pcs", "400x300x250"),
  L("L04", "3-ply RSC carton, plain brown", 3, "180/120/180 GSM, 18 BF, C-flute", 0.45, 10000, "pcs", "450x350x300"),
  L("L05", "5-ply RSC carton, plain brown", 5, "180/120/150/120/180 GSM, 20 BF, BC-flute", 0.85, 8000, "pcs", "500x400x300"),
  L("L06", "5-ply RSC carton, plain brown", 5, "180/120/150/120/180 GSM, 20 BF, BC-flute", 1.02, 8000, "pcs", "550x450x350"),
  L("L07", "5-ply RSC carton, plain brown", 5, "200/120/150/120/200 GSM, 22 BF, BC-flute", 1.15, 6000, "pcs", "600x400x400"),
  L("L08", "5-ply RSC carton, plain brown", 5, "200/120/150/120/200 GSM, 22 BF, BC-flute", 1.4, 6000, "pcs", "650x500x450"),
  L("L09", "5-ply RSC carton, 2-colour flexo print", 5, "180/120/150/120/180 GSM, 20 BF, BC-flute", 0.8, 10000, "pcs", "450x350x350"),
  L("L10", "5-ply die-cut tray", 5, "150/120/150/120/150 GSM, 18 BF", 0.4, 12000, "pcs", "400x300x80"),
  L("L11", "3-ply die-cut mailer box, E-flute", 3, "150/110/150 GSM, 16 BF, E-flute", 0.12, 25000, "pcs", "250x180x60"),
  L("L12", "3-ply die-cut mailer box, E-flute", 3, "150/110/150 GSM, 16 BF, E-flute", 0.17, 20000, "pcs", "320x240x80"),
  L("L13", "7-ply heavy-duty RSC carton", 7, "230/150/180/150/180/150/230 GSM, 26 BF", 2.9, 3000, "pcs", "800x600x500"),
  L("L14", "7-ply heavy-duty RSC carton", 7, "230/150/180/150/180/150/230 GSM, 26 BF", 4.1, 2000, "pcs", "1000x700x600"),
  L("L15", "Corrugated partition set, 12-cell", 3, "150/120/150 GSM, 16 BF", 0.15, 15000, "sets", "400x300 footprint"),
  L("L16", "Corrugated partition set, 24-cell", 3, "150/120/150 GSM, 16 BF", 0.26, 8000, "sets", "500x400 footprint"),
  L("L17", "3-ply corrugated layer pad", 3, "150/120/150 GSM, 16 BF", 0.4, 20000, "pcs", "1200x1000"),
  L("L18", "5-ply corrugated layer pad", 5, "150/120/150/120/150 GSM, 18 BF", 0.3, 15000, "pcs", "800x600"),
  L("L19", "5-ply open-ended corrugated sleeve", 5, "180/120/150/120/180 GSM, 20 BF", 0.95, 5000, "pcs", "600x400x500"),
  L("L20", "Single-face corrugated roll, 1000 mm x 50 m", 3, "120/120 GSM, B-flute (2-ply SF)", 6.5, 1500, "rolls"),
  L("L21", "Single-face corrugated roll, 1200 mm x 50 m", 3, "120/120 GSM, B-flute (2-ply SF)", 7.8, 1000, "rolls"),
  L("L22", "5-ply telescopic box (base + lid)", 5, "180/120/150/120/180 GSM, 20 BF", 1.3, 4000, "sets", "500x500x300"),
  L("L23", "7-ply pallet bin (bulk box)", 7, "250/150/180/150/180/150/250 GSM, 28 BF", 9.5, 800, "pcs", "1100x900x800"),
  L("L24", "3-ply die-cut inner fitment", 3, "150/110/150 GSM, 16 BF", 0.08, 30000, "pcs", "fits L03"),
  L("L25", "3-ply shelf-ready tray, 4-colour print", 3, "180/120/180 GSM, 18 BF, E-flute", 0.22, 15000, "pcs", "380x280x120"),
  L("L26", "5-ply RSC carton with hand holes", 5, "180/120/150/120/180 GSM, 20 BF", 0.7, 7000, "pcs", "450x300x300"),
  L("L27", "3-ply corrugated tube mailer for rods", 3, "150/120/150 GSM, 16 BF", 0.3, 6000, "pcs", "1000x80x80"),
  L("L28", "3-ply flat corrugated sheet", 3, "150/120/150 GSM, 16 BF", 0.42, 20000, "sheets", "1200x1000"),
  L("L29", "5-ply flat corrugated sheet", 5, "150/120/150/120/150 GSM, 18 BF", 0.75, 12000, "sheets", "1200x1000"),
  L("L30", "7-ply export carton, moisture-resistant coating", 7, "230/150/180/150/180/150/230 GSM, 26 BF, MR coated", 3.1, 4000, "pcs", "700x500x500"),
];

export const QUESTIONS: Question[] = [
  { id: "Q1", text: "Do you hold a valid ISO 9001:2015 certificate? Please attach it.", type: "yes_no", mandatory: true, ruleText: "Yes, and the attached certificate is valid on the RFQ close date" },
  { id: "Q2", text: "Do you hold FSC chain-of-custody certification?", type: "yes_no", mandatory: false },
  { id: "Q3", text: "Will you provide BCT/ECT lab test reports for each supplied SKU?", type: "yes_no", mandatory: true, ruleText: "Yes (\"on request\" needs review)" },
  { id: "Q4", text: "What is your monthly production capacity available for this buyer (units/month)?", type: "number", mandatory: false, ruleText: "Used as a capacity constraint in award scenarios" },
  { id: "Q5", text: "What is your standard lead time from PO to delivery (days)?", type: "number", mandatory: true, ruleText: "At most 21 days" },
  { id: "Q6", text: "Do you accept 60-day payment terms from invoice date?", type: "yes_no", mandatory: true, ruleText: "Yes" },
  { id: "Q7", text: "Do you use low-migration / food-safe inks for printed items?", type: "yes_no", mandatory: false },
  { id: "Q8", text: "Location of the manufacturing plant that will supply this order.", type: "text", mandatory: false },
];

export const RFQ: Rfq = {
  id: "RFQ-2026-PKG-014",
  title: "Corrugated packaging — Q1 FY27 requirement (30 lines)",
  buyerOrg: "Kaveri Home Appliances Pvt Ltd (fictional)",
  category: "Corrugated packaging",
  deliveryLocation: "Kaveri plant, Chakan MIDC, Pune 410501",
  issuedAt: "2026-12-07",
  closesAt: "2026-12-16",
  deliveryMonths: 3,
  terms: [
    "Prices in INR per RFQ unit of measure, ex-GST (GST on corrugated boxes, HSN 4819, is 5% from 22 Sep 2025).",
    "Delivery FOR Kaveri Chakan plant; state clearly if freight is extra.",
    "Payment 60 days from invoice date.",
    "Quote validity at least 90 days; prices firm for the quarter.",
    "State MOQ per line if any. Quarterly quantities are delivered over 3 months.",
    "Alternatives to the specified board/ply must be flagged and are subject to Quality approval.",
  ],
  lines: RFQ_LINES,
  questions: QUESTIONS,
};
