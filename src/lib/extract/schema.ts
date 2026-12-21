import { z } from "zod";

// The API limits union/nullable parameters in structured-output schemas, so the wire schema uses
// required fields with explicit "none" values ("" / 0 / "unknown"); fromWire() maps them back to null.
// The model copies values as written; it never converts units or currencies.

const LOC = 'Where the value is: an xlsx cell like "Quotation!E9", a docx paragraph like "P12", an email line like "line 3", a PDF page like "page 2", or "image" for photos.';
const QUOTE = "Verbatim text copied from the source at that locator that contains the value (for images: the text exactly as you read it).";
const Cite = { locator: z.string().describe(LOC), quote: z.string().describe(QUOTE) };
const Unit = z.enum(["pcs", "sets", "rolls", "sheets", "kg", "bundle", "unknown"]);
const Cur = z.enum(["INR", "USD", "unknown"]);

const WireLine = z.object({
  rfqLineId: z.string().describe('RFQ line id (L01..L30) this vendor line maps to, or "" if none'),
  vendorRef: z.string().describe('Vendor item code or number, or ""'),
  vendorDescription: z.string(),
  priceStated: z.boolean().describe("False if no price is given or it is unreadable"),
  price: z.number().describe("Price exactly as written, no conversion. 0 when priceStated is false."),
  currency: Cur,
  basisPer: z.number().describe("Quantity the price is for, e.g. 1, 100, 1000. 0 if unknown."),
  basisUnit: Unit,
  bundleSize: z.number().describe("Pieces per bundle when basisUnit is bundle, else 0"),
  priceSource: z.enum(["explicit", "historical_reference", "not_stated"]),
  moq: z.number().describe("Minimum order quantity for this line, 0 if none stated"),
  isAlternative: z.boolean().describe("True if the vendor offers a different specification than the RFQ line asks for"),
  alternativeNote: z.string().describe('How the offer differs, or ""'),
  confidence: z.enum(["high", "medium", "low"]),
  notes: z.string().describe('Ambiguities, assumptions, legibility problems, or ""'),
  ...Cite,
});

export const WireExtraction = z.object({
  documentKind: z.enum(["quote", "revision", "clarification", "certificate", "cover_email", "other"]),
  summary: z.string().describe("One or two sentences on what this document is"),
  revisionLabel: z.string().describe('e.g. "Rev 1", or ""'),
  supersedes: z.enum(["all", "lines", "none"]).describe('"all" only if the document explicitly says a quote replaces earlier quotes in full'),
  supersededLines: z.array(z.string()),
  supersessionStatement: z.string().describe('Verbatim supersession statement, or ""'),
  supersessionLocator: z.string(),
  corrections: z.array(z.object({ rfqLineId: z.string(), price: z.number(), currency: z.enum(["INR", "USD"]), basisPer: z.number(), basisUnit: Unit, ...Cite })),
  lines: z.array(WireLine),
  notQuoted: z.array(z.object({ rfqLineId: z.string(), reason: z.string(), locator: z.string(), quote: z.string() })),
  hasTerms: z.boolean().describe("True if the document states any commercial terms"),
  freight: z.enum(["included", "extra_actuals", "extra_fixed", "not_stated"]),
  freightNote: z.string(),
  freightLocator: z.string(),
  freightQuote: z.string(),
  discounts: z.array(z.object({ pct: z.number(), condition: z.string().describe('Exact condition, or "" if unconditional'), ...Cite })),
  paymentTermsDays: z.number().describe("0 if not stated"),
  validityDays: z.number().describe("0 if not stated"),
  leadTimeDays: z.number().describe("0 if not stated"),
  gstNote: z.string(),
  currencyNote: z.string(),
  answers: z.array(z.object({ questionId: z.string(), answer: z.string().describe("The vendor's answer in a few words, as stated"), confidence: z.enum(["high", "medium", "low"]), ...Cite })),
  certificates: z.array(z.object({ type: z.string(), holder: z.string(), certNumber: z.string(), validUntil: z.string().describe('ISO date YYYY-MM-DD, or ""'), ...Cite })),
  suspicious: z.array(z.object({ quote: z.string(), locator: z.string(), reason: z.string() })),
});
export type WireExtractionT = z.infer<typeof WireExtraction>;

// ---- Normalised shape used by the rest of the app ----
type BasisUnit = "pcs" | "sets" | "rolls" | "sheets" | "kg" | "bundle";
export interface ModelLineT {
  rfqLineId: string | null;
  vendorRef: string | null;
  vendorDescription: string;
  price: number | null;
  currency: "INR" | "USD" | null;
  basisPer: number | null;
  basisUnit: BasisUnit | null;
  bundleSize: number | null;
  priceSource: "explicit" | "historical_reference" | "not_stated";
  moq: number | null;
  isAlternative: boolean;
  alternativeNote: string | null;
  confidence: "high" | "medium" | "low";
  notes: string | null;
  locator: string;
  quote: string;
}
export interface ModelExtractionT {
  documentKind: WireExtractionT["documentKind"];
  summary: string;
  revision: {
    revisionLabel: string | null;
    supersedes: "all" | "lines" | "none";
    supersededLines: string[];
    statement: string | null;
    locator: string | null;
    quote: string | null;
    corrections: { rfqLineId: string; price: number; currency: "INR" | "USD"; basisPer: number; basisUnit: BasisUnit; locator: string; quote: string }[];
  };
  lines: ModelLineT[];
  notQuoted: { rfqLineId: string; reason: string; locator: string | null; quote: string | null }[];
  terms: {
    freight: "included" | "extra_actuals" | "extra_fixed" | "not_stated";
    freightNote: string | null;
    freightLocator: string | null;
    freightQuote: string | null;
    discounts: { pct: number; condition: string | null; locator: string; quote: string }[];
    paymentTermsDays: number | null;
    validityDays: number | null;
    leadTimeDays: number | null;
    gstNote: string | null;
    currencyNote: string | null;
  } | null;
  answers: { questionId: string; answer: string; confidence: "high" | "medium" | "low"; locator: string; quote: string }[];
  certificates: { type: string; holder: string | null; certNumber: string | null; validUntil: string | null; locator: string; quote: string }[];
  suspicious: { quote: string; locator: string; reason: string }[];
}

const s = (v: string) => (v && v.trim() ? v.trim() : null);
const n = (v: number) => (v && v > 0 ? v : null);
const u = (v: z.infer<typeof Unit>): BasisUnit | null => (v === "unknown" ? null : v);

export function fromWire(w: WireExtractionT): ModelExtractionT {
  return {
    documentKind: w.documentKind,
    summary: w.summary,
    revision: {
      revisionLabel: s(w.revisionLabel),
      supersedes: w.supersedes,
      supersededLines: w.supersededLines,
      statement: s(w.supersessionStatement),
      locator: s(w.supersessionLocator),
      quote: s(w.supersessionStatement),
      corrections: w.corrections.filter((c) => c.basisUnit !== "unknown").map((c) => ({ ...c, basisUnit: c.basisUnit as BasisUnit })),
    },
    lines: w.lines.map((l) => ({
      rfqLineId: s(l.rfqLineId),
      vendorRef: s(l.vendorRef),
      vendorDescription: l.vendorDescription,
      price: l.priceStated ? l.price : null,
      currency: l.currency === "unknown" ? null : l.currency,
      basisPer: n(l.basisPer),
      basisUnit: u(l.basisUnit),
      bundleSize: n(l.bundleSize),
      priceSource: l.priceSource,
      moq: n(l.moq),
      isAlternative: l.isAlternative,
      alternativeNote: s(l.alternativeNote),
      confidence: l.confidence,
      notes: s(l.notes),
      locator: l.locator,
      quote: l.quote,
    })),
    notQuoted: w.notQuoted.map((x) => ({ rfqLineId: x.rfqLineId, reason: x.reason, locator: s(x.locator), quote: s(x.quote) })),
    terms: w.hasTerms
      ? {
          freight: w.freight,
          freightNote: s(w.freightNote),
          freightLocator: s(w.freightLocator),
          freightQuote: s(w.freightQuote),
          discounts: w.discounts.map((d) => ({ pct: d.pct, condition: s(d.condition), locator: d.locator, quote: d.quote })),
          paymentTermsDays: n(w.paymentTermsDays),
          validityDays: n(w.validityDays),
          leadTimeDays: n(w.leadTimeDays),
          gstNote: s(w.gstNote),
          currencyNote: s(w.currencyNote),
        }
      : null,
    answers: w.answers,
    certificates: w.certificates.map((c) => ({ type: c.type, holder: s(c.holder), certNumber: s(c.certNumber), validUntil: s(c.validUntil), locator: c.locator, quote: c.quote })),
    suspicious: w.suspicious,
  };
}
