// Golden-truth shapes (evaluation only; the app must never import these outputs).

export interface Basis { per: number; unit: "pcs" | "sets" | "rolls" | "sheets" | "kg" | "bundle"; bundleSize: number | null }
export interface LineTruth {
  price: number;
  currency: "INR" | "USD";
  basis: Basis;
  priceSource: "explicit" | "historical_reference" | "not_stated";
  isAlternative: boolean;
  notes: string | null;
}
export interface TermsTruth {
  freight: string;
  discounts: { pct: number; condition: string }[];
  paymentTermsDays: number | null;
  validityDays: number | null;
  leadTimeDays: number | null;
  gst: string | null;
  other?: string[];
}
export interface CertTruth { type: string; certNumber: string | null; holder: string; validFrom: string | null; validUntil: string | null; validOnRfqClose: boolean | null; source: string }
export interface DocTruth {
  filename: string;
  parent: string | null;
  kind: "quote" | "revision" | "clarification" | "certificate" | "cover_email";
  supersedes: string | null;
  lines: Record<string, LineTruth | null> | null;
  terms: TermsTruth | null;
  answers: Record<string, string> | null;
  certificates: CertTruth[];
}
export interface FinalLine extends LineTruth { inrPerRfqUnit: number }
export interface SupplierTruth {
  supplierId: string;
  name: string;
  documents: DocTruth[];
  final: Record<string, FinalLine | null>;
  finalTerms: TermsTruth;
  finalAnswers: Record<string, string>;
  planted: string[];
}
export interface ManifestEntry { supplierId: string; filename: string; mime: string; receivedAt: string }
export interface SupplierBuild { manifest: ManifestEntry[]; truth: SupplierTruth }

export const MIME = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pdf: "application/pdf",
  jpg: "image/jpeg",
  eml: "message/rfc822",
};

export const perUnit = (unit: string): Basis => ({ per: 1, unit: unit as Basis["unit"], bundleSize: null });
