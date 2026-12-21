import type { Certificate, Evidence, ExtractedAnswer, ExtractedLine, ExtractedTerms, Extraction, SourceDocument } from "../domain/types";

// Buyer-facing names for term fields. Evidence and free-text notes are not reported as "changes".
const TERM_LABEL: Partial<Record<keyof ExtractedTerms, string>> = {
  freight: "Freight",
  discounts: "Discount",
  paymentTermsDays: "Payment terms",
  validityDays: "Quote validity",
  leadTimeDays: "Lead time",
  gstNote: "GST",
};
const FREIGHT_TEXT: Record<string, string> = { included: "included", extra_actuals: "extra at actuals", extra_fixed: "extra, fixed", not_stated: "not stated" };
function termText(k: keyof ExtractedTerms, v: unknown): string {
  if (k === "freight") return `"${FREIGHT_TEXT[String(v)] ?? String(v)}"`;
  if (k === "paymentTermsDays" || k === "validityDays" || k === "leadTimeDays") return `${v} days`;
  if (k === "discounts") return (v as { pct: number; condition: string | null }[]).map((d) => `${d.pct}%${d.condition ? ` if ${d.condition}` : ""}`).join(", ") || "none";
  return `"${String(v)}"`;
}

/** A submission unit = an email/file plus its attachments, received together. */
export interface Unit {
  id: string;
  receivedAt: string;
  docs: SourceDocument[];
  extractions: Extraction[];
  failed: SourceDocument[];
  pending: SourceDocument[];
}

export interface Candidate {
  line: ExtractedLine;
  docId: string;
  filename: string;
  receivedAt: string;
  unitId: string;
  kind: "quote" | "correction";
  superseded?: boolean;
  supersededBy?: string;
}

export interface MergedLine {
  rfqLineId: string;
  current: Candidate | null;
  alternative: Candidate | null;
  history: Candidate[];
  conflict: { a: Candidate; b: Candidate } | null;
}

export interface MergedSupplier {
  units: Unit[];
  lines: Map<string, MergedLine>;
  terms: ExtractedTerms | null;
  termsSource: string | null;
  termsNotes: string[];
  answers: Map<string, ExtractedAnswer & { filename: string }>;
  certificates: (Certificate & { filename: string })[];
  supersessions: { unitId: string; statement: string | null; evidence: Evidence | null; byDoc: string }[];
  notQuoted: Map<string, { reason: string; evidence: Evidence | null }>;
  suspicious: { quote: string; locator: string; reason: string; docId: string; filename: string }[];
  failedDocs: SourceDocument[];
  pendingDocs: SourceDocument[];
}

const priceKey = (l: ExtractedLine) => `${l.price}|${l.currency}|${l.basis?.per}|${l.basis?.unit}|${l.basis?.bundleSize ?? ""}|${l.priceSource}`;

export function buildUnits(docs: SourceDocument[], extractions: Record<string, Extraction>): Unit[] {
  const roots = docs.filter((d) => !d.parentId).sort((a, b) => a.receivedAt.localeCompare(b.receivedAt) || a.filename.localeCompare(b.filename));
  return roots.map((root) => {
    const members = [root, ...docs.filter((d) => d.parentId === root.id)];
    return {
      id: root.id,
      receivedAt: root.receivedAt,
      docs: members,
      extractions: members.map((d) => extractions[d.id]).filter(Boolean),
      failed: members.filter((d) => d.status === "failed"),
      pending: members.filter((d) => d.status !== "extracted" && d.status !== "failed"),
    };
  });
}

const hasQuoteLines = (u: Unit) => u.extractions.some((x) => x.lines.some((l) => l.rfqLineId));

/**
 * Index i of units that supersede all earlier units. A unit supersedes when it says so itself, or when
 * a later unit with no quote lines of its own (a clarification) says "supersedes in full": then the
 * latest quote-bearing unit before that clarification is the authoritative one.
 */
function supersedingUnits(units: Unit[]): Map<number, { statement: string | null; evidence: Evidence | null; byDoc: string }> {
  const out = new Map<number, { statement: string | null; evidence: Evidence | null; byDoc: string }>();
  units.forEach((u, i) => {
    for (const x of u.extractions) {
      if (x.revision.supersedes !== "all") continue;
      const info = { statement: x.revision.statement, evidence: x.revision.evidence, byDoc: x.docId };
      if (hasQuoteLines(u)) out.set(i, info);
      else {
        for (let j = i - 1; j >= 0; j--) {
          if (hasQuoteLines(units[j])) {
            out.set(j, info);
            break;
          }
        }
      }
    }
  });
  return out;
}

export function mergeSupplier(docs: SourceDocument[], extractions: Record<string, Extraction>): MergedSupplier {
  const units = buildUnits(docs, extractions);
  const sup = supersedingUnits(units);
  const lines = new Map<string, MergedLine>();
  const get = (id: string) => {
    let m = lines.get(id);
    if (!m) lines.set(id, (m = { rfqLineId: id, current: null, alternative: null, history: [], conflict: null }));
    return m;
  };
  const filenameOf = (docId: string) => docs.find((d) => d.id === docId)?.filename ?? docId;
  let terms: ExtractedTerms | null = null;
  let termsSource: string | null = null;
  const termsNotes: string[] = [];
  const answers = new Map<string, ExtractedAnswer & { filename: string }>();
  const certificates: (Certificate & { filename: string })[] = [];
  const notQuoted = new Map<string, { reason: string; evidence: Evidence | null }>();
  const suspicious: MergedSupplier["suspicious"] = [];

  units.forEach((u, i) => {
    const supersedes = sup.get(i);
    if (supersedes) {
      for (const m of lines.values()) {
        for (const c of m.history) if (!c.superseded) Object.assign(c, { superseded: true, supersededBy: u.id });
        m.current = null;
        m.alternative = null;
        m.conflict = null;
      }
      notQuoted.clear();
      if (terms) termsNotes.push(`Terms from ${termsSource} superseded by ${filenameOf(u.id)}.`);
      terms = null;
    }
    for (const x of u.extractions) {
      const filename = filenameOf(x.docId);
      for (const l of x.lines) {
        if (!l.rfqLineId) continue;
        const m = get(l.rfqLineId);
        const cand: Candidate = { line: l, docId: x.docId, filename, receivedAt: u.receivedAt, unitId: u.id, kind: "quote" };
        m.history.push(cand);
        if (l.isAlternative) {
          m.alternative = cand;
          continue;
        }
        if (!m.current) m.current = cand;
        else if (m.current.unitId === u.id) {
          // Same submission quotes the line twice: keep first, flag via duplicate mapping on the line.
          if (priceKey(m.current.line) !== priceKey(l)) m.conflict = { a: m.current, b: cand };
        } else if (priceKey(m.current.line) !== priceKey(l)) {
          // Later document, no supersession statement: no latest-file-wins.
          m.conflict = { a: m.current, b: cand };
          m.current = cand;
        } else m.current = cand;
      }
      for (const c of x.revision.corrections) {
        const m = get(c.rfqLineId);
        const base = m.current?.line;
        const corrected: ExtractedLine = {
          rfqLineId: c.rfqLineId,
          vendorRef: base?.vendorRef ?? null,
          vendorDescription: base?.vendorDescription ?? `Correction for ${c.rfqLineId}`,
          price: c.price,
          currency: c.currency,
          basis: c.basis,
          priceSource: "explicit",
          moq: base?.moq ?? null,
          isAlternative: false,
          alternativeNote: null,
          confidence: "high",
          notes: `Supplier correction: ${c.evidence.quote}`,
          evidence: c.evidence,
          flags: ["supplier_correction"],
        };
        const cand: Candidate = { line: corrected, docId: x.docId, filename, receivedAt: u.receivedAt, unitId: u.id, kind: "correction" };
        if (m.current) Object.assign(m.current, { superseded: true, supersededBy: x.docId });
        m.history.push(cand);
        m.current = cand;
        m.conflict = null;
      }
      for (const n of x.notQuoted) if (!lines.get(n.rfqLineId)?.current) notQuoted.set(n.rfqLineId, { reason: n.reason, evidence: n.evidence });
      if (x.terms) {
        if (!terms) {
          terms = { ...x.terms };
          termsSource = filename;
        } else {
          const t: ExtractedTerms = terms;
          const merged: ExtractedTerms = { ...t };
          (Object.keys(x.terms) as (keyof ExtractedTerms)[]).forEach((k) => {
            const v = x.terms![k];
            const empty = v === null || v === "not_stated" || (Array.isArray(v) && v.length === 0);
            if (empty) return;
            const prev = t[k];
            const prevEmpty = prev === null || prev === "not_stated" || (Array.isArray(prev) && prev.length === 0);
            if (!prevEmpty && JSON.stringify(prev) !== JSON.stringify(v) && TERM_LABEL[k])
              termsNotes.push(`${TERM_LABEL[k]} changed from ${termText(k, prev)} (${termsSource}) to ${termText(k, v)} (${filename}). The later document's value is used.`);
            (merged as unknown as Record<string, unknown>)[k] = v;
          });
          terms = merged;
          termsSource = `${termsSource} + ${filename}`;
        }
      }
      for (const a of x.answers) answers.set(a.questionId, { ...a, filename });
      for (const c of x.certificates) certificates.push({ ...c, filename });
      for (const s of x.suspicious) suspicious.push({ ...s, docId: x.docId, filename });
    }
  });

  return {
    units,
    lines,
    terms,
    termsSource,
    termsNotes,
    answers,
    certificates,
    supersessions: [...sup.entries()].map(([i, s]) => ({ unitId: units[i].id, ...s })),
    notQuoted,
    suspicious,
    failedDocs: units.flatMap((u) => u.failed),
    pendingDocs: units.flatMap((u) => u.pending),
  };
}
