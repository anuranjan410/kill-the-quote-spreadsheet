// Domain types shared across the app. All data in this prototype is synthetic.

export type Uom = "pcs" | "sets" | "rolls" | "sheets";
export type BasisUnit = "pcs" | "sets" | "rolls" | "sheets" | "kg" | "bundle";
export type Currency = "INR" | "USD";

export type FieldStatus =
  | "VERIFIED"
  | "NEEDS_REVIEW"
  | "NOT_STATED"
  | "CONFLICTING"
  | "EXTRACTION_FAILED"
  | "NOT_APPLICABLE";
export type Comparability = "COMPARABLE" | "PARTIALLY_COMPARABLE" | "BLOCKED";
export type Qualification = "PASS" | "FAIL" | "NEEDS_REVIEW" | "NOT_STATED";
/** elsewhere = the text was found, but only far from where the AI said: weaker evidence, needs a look. */
export type EvidenceStatus = "matched" | "relocated" | "elsewhere" | "not_found" | "image_read" | "pdf_unverified";
export type Confidence = "high" | "medium" | "low";

export interface RfqLine {
  id: string; // L01..L30
  description: string;
  ply: 3 | 5 | 7;
  dimsMm?: string; // L x W x H (internal)
  board: string; // e.g. "150 GSM kraft, 18 BF"
  weightKgPerUnit: number; // RFQ spec weight, used for per-kg conversion
  uom: Uom;
  qty: number; // quarterly quantity
}

export type QuestionType = "yes_no" | "number" | "text" | "date";
export interface Question {
  id: string; // Q1..Q8
  text: string;
  type: QuestionType;
  mandatory: boolean;
  ruleText?: string;
}

export interface Rfq {
  id: string;
  title: string;
  buyerOrg: string;
  category: string;
  deliveryLocation: string;
  issuedAt: string;
  closesAt: string;
  deliveryMonths: number; // quarterly volume delivered over N months
  terms: string[];
  lines: RfqLine[];
  questions: Question[];
}

export interface SupplierMaster {
  id: string;
  name: string;
  contactName: string;
  email: string;
  city: string;
}

export interface SourceDocument {
  id: string;
  supplierId: string;
  filename: string;
  mime: string;
  receivedAt: string;
  sha256: string;
  size: number;
  parentId?: string; // e.g. attachment of an email
  status: "received" | "queued" | "processing" | "extracted" | "failed";
  error?: string;
  jobStartedAt?: string;
}

export interface Evidence {
  docId: string;
  locator: string; // "Sheet1!E7", "P12", "line 8", "page 2", "image"
  quote: string;
  status: EvidenceStatus;
}

export interface PriceBasis {
  per: number; // e.g. 100 for "per 100 pcs"
  unit: BasisUnit;
  bundleSize?: number | null; // pieces per bundle when unit = bundle
}

export interface ExtractedLine {
  rfqLineId: string | null;
  vendorRef: string | null;
  vendorDescription: string;
  price: number | null;
  currency: Currency | null;
  basis: PriceBasis | null;
  priceSource: "explicit" | "historical_reference" | "not_stated";
  moq: number | null;
  isAlternative: boolean;
  alternativeNote: string | null;
  confidence: Confidence;
  notes: string | null;
  evidence: Evidence;
  // Set by code, never by the model:
  formulaCheck?: { formula: string; cached: number; computed: number } | null;
  flags?: string[];
}

export interface ExtractedDiscount {
  pct: number;
  condition: string | null;
  evidence: Evidence;
}

export interface ExtractedTerms {
  freight: "included" | "extra_actuals" | "extra_fixed" | "not_stated";
  freightNote: string | null;
  freightEvidence: Evidence | null;
  discounts: ExtractedDiscount[];
  paymentTermsDays: number | null;
  validityDays: number | null;
  leadTimeDays: number | null;
  gstNote: string | null;
  currencyNote: string | null;
}

export interface ExtractedAnswer {
  questionId: string;
  answer: string;
  confidence: Confidence;
  evidence: Evidence;
}

export interface Certificate {
  type: string; // "ISO 9001:2015"
  holder: string | null;
  certNumber: string | null;
  validUntil: string | null; // ISO date
  evidence: Evidence;
}

export interface RevisionInfo {
  kind: "quote" | "revision" | "clarification" | "certificate" | "cover_email" | "other";
  revisionLabel: string | null;
  supersedes: "all" | "lines" | "none";
  supersededLines: string[];
  statement: string | null;
  evidence: Evidence | null;
  // A clarification may correct specific values:
  corrections: { rfqLineId: string; price: number; currency: Currency; basis: PriceBasis; evidence: Evidence }[];
}

export interface SuspiciousContent {
  quote: string;
  locator: string;
  reason: string;
}

export interface Extraction {
  docId: string;
  supplierId: string;
  model: string;
  extractedAt: string;
  durationMs: number;
  usage?: { input: number; output: number; cacheRead: number };
  summary: string;
  revision: RevisionInfo;
  lines: ExtractedLine[];
  terms: ExtractedTerms | null;
  answers: ExtractedAnswer[];
  certificates: Certificate[];
  suspicious: SuspiciousContent[];
  notQuoted: { rfqLineId: string; reason: string; evidence: Evidence | null }[];
  warnings: string[]; // post-validation warnings (dropped ids, duplicates…)
}

// Buyer decisions that change the computed state. Each is also a ledger event.
export type Override =
  | { kind: "accept_value"; supplierId: string; rfqLineId: string; at: string; by: string; reason?: string }
  | { kind: "correct_value"; supplierId: string; rfqLineId: string; price: number; currency: Currency; basis: PriceBasis; at: string; by: string; reason: string }
  | { kind: "reject_value"; supplierId: string; rfqLineId: string; at: string; by: string; reason: string }
  | { kind: "pick_formula_value"; supplierId: string; rfqLineId: string; choice: "cached" | "computed"; at: string; by: string; reason?: string }
  | { kind: "accept_alternative"; supplierId: string; rfqLineId: string; at: string; by: string; reason: string }
  | { kind: "confirm_historical"; supplierId: string; rfqLineId: string; at: string; by: string; reason?: string }
  | { kind: "set_weight"; rfqLineId: string; weightKgPerUnit: number; at: string; by: string; reason: string }
  | { kind: "accept_answer"; supplierId: string; questionId: string; result: Qualification; at: string; by: string; reason: string };

export interface FxApproval {
  currency: Currency;
  inrPerUnit: number;
  source: string;
  approvedBy: string;
  at: string;
}

export interface Policy {
  compareExGst: boolean;
  mandatoryLeadTimeMaxDays: number;
  requiredPaymentDays: number;
  freightAllowancePct: number | null; // buyer-entered estimate for freight-at-actuals, % of value
}

export interface WorkspaceState {
  rfq: Rfq;
  suppliers: SupplierMaster[];
  documents: SourceDocument[];
  extractions: Record<string, Extraction>; // by docId
  overrides: Override[];
  fx: FxApproval[];
  policy: Policy;
  outbox: OutboxMessage[];
  awards: AwardRecord[];
}

export interface OutboxMessage {
  id: string;
  to: string;
  supplierId: string | null;
  subject: string;
  body: string;
  createdAt: string;
  createdBy: string;
  kind: "rfx_release" | "clarification";
  status: "draft" | "queued_stub";
}

export interface AwardRecord {
  id: string;
  scenarioParams: unknown;
  inputHash: string;
  allocation: { rfqLineId: string; supplierId: string; inrPerUnit: number; value: number }[];
  excluded: { rfqLineId: string; reason: string }[];
  total: number;
  status: "PENDING_APPROVAL" | "APPROVED" | "REJECTED";
  submittedBy: string;
  submittedAt: string;
  decidedBy?: string;
  decidedAt?: string;
  comment?: string;
  note: string;
}
