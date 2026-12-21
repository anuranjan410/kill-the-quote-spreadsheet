import type { ExtractedLine, Extraction, SourceDocument, WorkspaceState } from "../../src/lib/domain/types";
import { RFQ } from "../../src/lib/seed/rfq";
import { DEFAULT_POLICY, SUPPLIERS } from "../../src/lib/seed/suppliers";

export const doc = (id: string, supplierId: string, receivedAt: string, extra: Partial<SourceDocument> = {}): SourceDocument => ({
  id,
  supplierId,
  filename: id + ".xlsx",
  mime: "x",
  receivedAt,
  sha256: id,
  size: 1,
  status: "extracted",
  ...extra,
});

export const line = (rfqLineId: string, price: number | null, extra: Partial<ExtractedLine> = {}): ExtractedLine => ({
  rfqLineId,
  vendorRef: null,
  vendorDescription: rfqLineId,
  price,
  currency: "INR",
  basis: { per: 1, unit: "pcs", bundleSize: null },
  priceSource: "explicit",
  moq: null,
  isAlternative: false,
  alternativeNote: null,
  confidence: "high",
  notes: null,
  evidence: { docId: "d", locator: "A1", quote: String(price), status: "matched" },
  flags: [],
  ...extra,
});

export const extraction = (docId: string, supplierId: string, lines: ExtractedLine[], extra: Partial<Extraction> = {}): Extraction => ({
  docId,
  supplierId,
  model: "test",
  extractedAt: "2026-12-20T00:00:00Z",
  durationMs: 1,
  summary: "",
  revision: { kind: "quote", revisionLabel: null, supersedes: "none", supersededLines: [], statement: null, evidence: null, corrections: [] },
  lines,
  terms: { freight: "included", freightNote: null, freightEvidence: null, discounts: [], paymentTermsDays: 60, validityDays: 90, leadTimeDays: 14, gstNote: null, currencyNote: null },
  answers: [],
  certificates: [],
  suspicious: [],
  notQuoted: [],
  warnings: [],
  ...extra,
});

export function state(documents: SourceDocument[], extractions: Extraction[], patch: Partial<WorkspaceState> = {}): WorkspaceState {
  return {
    rfq: RFQ,
    suppliers: SUPPLIERS,
    documents,
    extractions: Object.fromEntries(extractions.map((x) => [x.docId, x])),
    overrides: [],
    fx: [],
    policy: DEFAULT_POLICY,
    outbox: [],
    awards: [],
    ...patch,
  };
}
