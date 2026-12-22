import type { Evidence, EvidenceStatus, Extraction, ExtractedLine } from "../domain/types";
import type { ParsedDocument } from "../ingest/types";
import type { ModelExtractionT } from "./schema";
import { mergeSuspicious, scanInjection } from "./injection";

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[₹,]/g, "")
    .replace(/rs\.?/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** Numbers that appear in a piece of text, ignoring thousands separators. */
export function numbersIn(text: string): number[] {
  const out: number[] = [];
  for (const m of text.replace(/(\d),(?=\d)/g, "$1").matchAll(/\d+(?:\.\d+)?/g)) out.push(parseFloat(m[0]));
  return out;
}

/** How many units (lines, paragraphs, pages) either side of the cited one still count as "the same place". */
const NEAR = 2;

function sameLocator(a: string, b: string) {
  return a.replace(/\s+/g, "").toLowerCase() === b.replace(/\s+/g, "").toLowerCase();
}

/** Where a locator points: an xlsx cell locator also matches other cells in the same row. */
function rowOf(locator: string): { sheet: string; row: number } | null {
  const m = /^(.+)!\$?[A-Z]{1,3}\$?(\d+)$/.exec(locator.trim());
  return m ? { sheet: m[1], row: parseInt(m[2], 10) } : null;
}

export function verifyQuote(parsed: ParsedDocument, locator: string, quote: string, mustContain?: number | null): { status: EvidenceStatus; locator: string } {
  if (parsed.format === "image") return { status: "image_read", locator: "image" };
  const q = norm(quote);
  if (!q) return { status: "not_found", locator };
  const containsNumber = (text: string) => mustContain == null || numbersIn(text).some((n) => Math.abs(n - mustContain) < 1e-6);

  const contains = (unitText: string) => {
    const t = norm(unitText);
    return t.includes(q) || (q.length > 3 && q.includes(t) && t.length > 0);
  };

  // 1. Exact locator
  const direct = parsed.units.filter((u) => sameLocator(u.locator, locator));
  // The number must appear in the SOURCE text. Never in the model's own quote, or a fabricated
  // price wrapped around real cell text would pass.
  if (direct.some((u) => contains(u.text) && containsNumber(u.text))) return { status: "matched", locator };

  // 2. Same spreadsheet row (model cited a neighbouring cell)
  const r = rowOf(locator);
  if (r) {
    const rowUnits = parsed.units.filter((u) => {
      const ur = rowOf(u.locator);
      return ur && ur.sheet === r.sheet && ur.row === r.row;
    });
    const hit = rowUnits.find((u) => contains(u.text) && containsNumber(u.text));
    if (hit) return { status: "relocated", locator: hit.locator };
  }

  // 3. Near the cited place (a paragraph or line or two away): the AI was slightly off, the value is real.
  const at = parsed.units.findIndex((u) => sameLocator(u.locator, locator));
  if (at >= 0) {
    const near = parsed.units.slice(Math.max(0, at - NEAR), at + NEAR + 1).find((u) => contains(u.text) && containsNumber(u.text));
    if (near) return { status: "relocated", locator: near.locator };
  }

  if (parsed.format === "pdf") {
    // PDF text layers often reorder table text; fall back to a looser token check on the cited page.
    const page = parsed.units.find((u) => sameLocator(u.locator, locator));
    if (page && containsNumber(page.text) && q.split(" ").filter((w) => w.length > 2).every((w) => norm(page.text).includes(w))) return { status: "matched", locator };
  }

  // 4. Only somewhere else in the document. Common numbers (12, 42, 100) appear in many places, so this
  // is shown as weaker evidence: the buyer is asked to look, it never counts as confirmed.
  const anywhere = parsed.units.find((u) => contains(u.text) && containsNumber(u.text));
  if (anywhere) return { status: "elsewhere", locator: anywhere.locator };

  return { status: parsed.format === "pdf" ? "pdf_unverified" : "not_found", locator };
}

function moqInSource(parsed: ParsedDocument, locator: string, moq: number): boolean {
  const has = (t: string) => numbersIn(t).some((n) => Math.abs(n - moq) < 1e-6);
  const r = rowOf(locator);
  if (r) return parsed.units.some((u) => { const ur = rowOf(u.locator); return ur && ur.sheet === r.sheet && ur.row === r.row && has(u.text); });
  const at = parsed.units.findIndex((u) => sameLocator(u.locator, locator));
  if (at < 0) return parsed.units.some((u) => has(u.text));
  return parsed.units.slice(Math.max(0, at - NEAR), at + NEAR + 1).some((u) => has(u.text));
}

export interface VerifyInput {
  docId: string;
  supplierId: string;
  model: string;
  durationMs: number;
  usage?: Extraction["usage"];
  validLineIds: Set<string>;
}

export function buildExtraction(raw: ModelExtractionT, parsed: ParsedDocument, input: VerifyInput): Extraction {
  const warnings: string[] = [];
  const ev = (locator: string, quote: string, n?: number | null): Evidence => {
    const v = verifyQuote(parsed, locator, quote, n);
    return { docId: input.docId, locator: v.locator, quote, status: v.status };
  };

  const seen = new Map<string, number>();
  const lines: ExtractedLine[] = [];
  for (const l of raw.lines) {
    let rfqLineId = l.rfqLineId?.trim().toUpperCase() ?? null;
    if (rfqLineId && /^L\d$/.test(rfqLineId)) rfqLineId = "L0" + rfqLineId.slice(1);
    const flags: string[] = [];
    if (rfqLineId && !input.validLineIds.has(rfqLineId)) {
      warnings.push(`Model mapped "${l.vendorDescription}" to unknown RFQ line ${rfqLineId}; mapping dropped.`);
      flags.push("unknown_rfq_line");
      rfqLineId = null;
    }
    if (rfqLineId) {
      const count = (seen.get(rfqLineId) ?? 0) + 1;
      seen.set(rfqLineId, count);
      if (count > 1) {
        flags.push("duplicate_mapping");
        warnings.push(`${rfqLineId} was mapped more than once in this document.`);
      }
    }
    const evidence = ev(l.locator, l.quote, l.price);
    if (l.price !== null && evidence.status === "not_found") flags.push("evidence_not_found");
    // The MOQ must be written in the same spreadsheet row, or the same line/paragraph as the price.
    if (l.moq && l.moq > 0 && parsed.format !== "image" && !moqInSource(parsed, evidence.locator, l.moq)) flags.push("moq_not_in_source");

    // Formula check: any formula mismatch on the same spreadsheet row as the evidence.
    let formulaCheck: ExtractedLine["formulaCheck"] = null;
    const r = rowOf(evidence.locator);
    if (r) {
      const mm = parsed.formulaMismatches.find((m) => m.sheet === r.sheet && m.row === r.row);
      if (mm) {
        formulaCheck = { formula: mm.formula, cached: mm.cached, computed: mm.computed };
        flags.push("formula_cache_mismatch");
      }
    }

    lines.push({
      rfqLineId,
      vendorRef: l.vendorRef,
      vendorDescription: l.vendorDescription,
      price: l.price,
      currency: l.currency,
      basis: l.basisPer && l.basisUnit ? { per: l.basisPer, unit: l.basisUnit, bundleSize: l.bundleSize } : null,
      priceSource: l.priceSource,
      moq: l.moq,
      isAlternative: l.isAlternative,
      alternativeNote: l.alternativeNote,
      confidence: l.confidence,
      notes: l.notes,
      evidence,
      formulaCheck,
      flags,
    });
  }
  // Mismatch on a row the model did not cite (e.g. the "per pc" cell): attach by row of any cited cell.
  for (const mm of parsed.formulaMismatches) {
    if (!lines.some((l) => l.formulaCheck && rowOf(l.evidence.locator)?.row === mm.row)) {
      const owner = lines.find((l) => {
        const r = rowOf(l.evidence.locator);
        return r && r.sheet === mm.sheet && r.row === mm.row;
      });
      if (owner) owner.formulaCheck = { formula: mm.formula, cached: mm.cached, computed: mm.computed };
      else warnings.push(`Formula mismatch at ${mm.locator} (${mm.formula}: cached ${mm.cached}, recomputed ${mm.computed}) not linked to an extracted line.`);
    }
  }

  const t = raw.terms;
  return {
    docId: input.docId,
    supplierId: input.supplierId,
    model: input.model,
    extractedAt: new Date().toISOString(),
    durationMs: input.durationMs,
    usage: input.usage,
    summary: raw.summary,
    revision: {
      kind: raw.documentKind,
      revisionLabel: raw.revision.revisionLabel,
      supersedes: raw.revision.supersedes,
      supersededLines: raw.revision.supersededLines,
      statement: raw.revision.statement,
      evidence: raw.revision.locator && raw.revision.quote ? ev(raw.revision.locator, raw.revision.quote) : null,
      corrections: raw.revision.corrections.map((c) => ({
        rfqLineId: c.rfqLineId,
        price: c.price,
        currency: c.currency,
        basis: { per: c.basisPer, unit: c.basisUnit, bundleSize: null },
        evidence: ev(c.locator, c.quote, c.price),
      })),
    },
    lines,
    terms: t
      ? {
          freight: t.freight,
          freightNote: t.freightNote,
          freightEvidence: t.freightLocator && t.freightQuote ? ev(t.freightLocator, t.freightQuote) : null,
          discounts: t.discounts.map((d) => ({ pct: d.pct, condition: d.condition, evidence: ev(d.locator, d.quote, d.pct) })),
          paymentTermsDays: t.paymentTermsDays,
          validityDays: t.validityDays,
          leadTimeDays: t.leadTimeDays,
          gstNote: t.gstNote,
          currencyNote: t.currencyNote,
        }
      : null,
    answers: raw.answers.map((a) => ({ questionId: a.questionId, answer: a.answer, confidence: a.confidence, evidence: ev(a.locator, a.quote) })),
    certificates: raw.certificates.map((c) => ({ type: c.type, holder: c.holder, certNumber: c.certNumber, validUntil: c.validUntil, evidence: ev(c.locator, c.quote) })),
    suspicious: mergeSuspicious(raw.suspicious, scanInjection(parsed.units)),
    notQuoted: raw.notQuoted.map((n) => ({ rfqLineId: n.rfqLineId, reason: n.reason, evidence: n.locator && n.quote ? ev(n.locator, n.quote) : null })),
    warnings,
  };
}
