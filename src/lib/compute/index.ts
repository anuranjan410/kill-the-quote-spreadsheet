import { createHash } from "node:crypto";
import type { Comparability, Evidence, ExtractedLine, FieldStatus, Override, RfqLine, SupplierMaster, WorkspaceState } from "../domain/types";
import { HISTORICAL_CONTRACTS } from "../seed/suppliers";
import { mergeSupplier, type Candidate, type MergedSupplier } from "./merge";
import { normalisePrice, latestFx } from "./normalise";
import { qualify, type QualificationResult } from "./qualify";

export type Action =
  | "accept_value"
  | "correct_value"
  | "reject_value"
  | "pick_formula_value"
  | "approve_fx"
  | "accept_alternative"
  | "confirm_historical"
  | "set_weight"
  | "draft_question";

export interface HistoryItem {
  docId: string;
  filename: string;
  receivedAt: string;
  price: number | null;
  currency: string | null;
  basis: string;
  superseded: boolean;
  kind: string;
  quote: string;
  locator: string;
}

export interface Cell {
  supplierId: string;
  rfqLineId: string;
  status: FieldStatus;
  comparability: Comparability;
  reasons: string[]; // why not fully comparable / why blocked
  caveats: string[];
  raw: { price: number | null; currency: string | null; basis: string; priceSource: string } | null;
  inrPerUnit: number | null;
  value: number | null; // qty × inrPerUnit (only when not BLOCKED)
  formula: string;
  evidence: Evidence | null;
  sourceFile: string | null;
  confidence: string | null;
  notes: string | null;
  moq: number | null;
  /** Minimum order is above the RFQ quantity: the award skips this cell and says why. */
  moqConflict: boolean;
  vendorDescription: string | null;
  formulaCheck: ExtractedLine["formulaCheck"];
  history: HistoryItem[];
  actions: Action[];
  buyerDecision: string | null;
  isAlternativeSlot?: boolean;
  alternativeNote?: string | null;
}

export interface SupplierSummary {
  supplier: SupplierMaster;
  qualification: QualificationResult;
  coverage: { quoted: number; comparable: number; partial: number; blocked: number; notQuoted: number; alternatives: number };
  comparableValue: number; // Σ value over non-blocked lines
  linesIncluded: number;
  coverageLine: string;
  terms: MergedSupplier["terms"];
  termsNotes: string[];
  discounts: { pct: number; condition: string | null; evidence: Evidence }[];
  freight: string;
  documents: { id: string; filename: string; status: string; receivedAt: string; parentId?: string; error?: string }[];
  supersessions: MergedSupplier["supersessions"];
  suspicious: MergedSupplier["suspicious"];
  processing: { pending: number; failed: number };
  gstAnomaly: string | null;
}

export interface Exception {
  id: string;
  severity: "blocking" | "review" | "info";
  supplierId: string;
  rfqLineId?: string;
  type: string;
  title: string;
  detail: string;
  actions: Action[];
}

export interface Computed {
  lines: { line: RfqLine; cells: Record<string, Cell>; alternatives: Record<string, Cell> }[];
  suppliers: SupplierSummary[];
  exceptions: Exception[];
  inputHash: string;
  fxApproved: { currency: string; inrPerUnit: number; approvedBy: string; at: string; source: string }[];
}

const basisText = (l: ExtractedLine) =>
  l.basis ? `per ${l.basis.per === 1 ? "" : l.basis.per + " "}${l.basis.unit}${l.basis.unit === "bundle" && l.basis.bundleSize ? ` of ${l.basis.bundleSize}` : ""}` : "basis not stated";

const ovFor = (overrides: Override[], supplierId: string, lineId: string) =>
  overrides.filter((o) => "supplierId" in o && o.supplierId === supplierId && "rfqLineId" in o && o.rfqLineId === lineId);

function lastOf<K extends Override["kind"]>(list: Override[], kind: K): Extract<Override, { kind: K }> | undefined {
  const f = list.filter((o) => o.kind === kind);
  return f[f.length - 1] as Extract<Override, { kind: K }> | undefined;
}

function buildCell(
  state: WorkspaceState,
  m: MergedSupplier,
  supplierId: string,
  line: RfqLine,
  cand: Candidate | null,
  opts: { alternativeSlot: boolean; conflict: boolean },
): Cell {
  const ov = ovFor(state.overrides, supplierId, line.id);
  const weightOv = [...state.overrides].reverse().find((o) => o.kind === "set_weight" && o.rfqLineId === line.id) as Extract<Override, { kind: "set_weight" }> | undefined;
  const history: HistoryItem[] = (m.lines.get(line.id)?.history ?? [])
    .filter((c) => !!c.line.isAlternative === opts.alternativeSlot)
    .map((c) => ({
      docId: c.docId,
      filename: c.filename,
      receivedAt: c.receivedAt,
      price: c.line.price,
      currency: c.line.currency,
      basis: basisText(c.line),
      superseded: !!c.superseded,
      kind: c.kind,
      quote: c.line.evidence.quote,
      locator: c.line.evidence.locator,
    }));
  const base: Cell = {
    supplierId,
    rfqLineId: line.id,
    status: "NOT_STATED",
    comparability: "BLOCKED",
    reasons: [],
    caveats: [],
    raw: null,
    inrPerUnit: null,
    value: null,
    formula: "",
    evidence: null,
    sourceFile: null,
    confidence: null,
    notes: null,
    moq: null,
    moqConflict: false,
    vendorDescription: null,
    formulaCheck: null,
    history,
    actions: [],
    buyerDecision: null,
    isAlternativeSlot: opts.alternativeSlot,
  };

  const rejected = lastOf(ov, "reject_value");
  const corrected = lastOf(ov, "correct_value");
  const accepted = lastOf(ov, "accept_value");

  if (!cand && !corrected) {
    if (opts.alternativeSlot) return base;
    const nq = m.notQuoted.get(line.id);
    const pending = m.pendingDocs.length > 0;
    const failed = m.failedDocs.length > 0;
    base.status = failed ? "EXTRACTION_FAILED" : "NOT_STATED";
    base.reasons.push(pending ? "Supplier documents still being processed" : failed ? "A supplier document failed to extract" : nq ? `Not quoted: ${nq.reason}` : "Not quoted");
    base.evidence = nq?.evidence ?? null;
    base.actions = ["draft_question", "correct_value"];
    return base;
  }

  const line_ = cand?.line ?? null;
  const cell = base;
  if (line_) {
    cell.evidence = line_.evidence;
    cell.sourceFile = cand!.filename;
    cell.confidence = line_.confidence;
    cell.notes = line_.notes;
    cell.moq = line_.moq;
    cell.vendorDescription = line_.vendorDescription;
    cell.formulaCheck = line_.formulaCheck ?? null;
    cell.alternativeNote = line_.alternativeNote;
  }

  const reasons: string[] = [];
  const review: string[] = [];
  let status: FieldStatus = "VERIFIED";
  let blocked = false;
  let price = line_?.price ?? null;
  let currency = line_?.currency ?? null;
  let basis = line_?.basis ?? null;
  let priceSource = line_?.priceSource ?? "explicit";

  if (corrected) {
    price = corrected.price;
    currency = corrected.currency;
    basis = corrected.basis;
    priceSource = "explicit";
    cell.buyerDecision = `Corrected by ${corrected.by}: ${corrected.reason}`;
  } else if (line_) {
    // Historical reference ("same as last year")
    if (line_.priceSource === "historical_reference" && price === null) {
      const hist = HISTORICAL_CONTRACTS[supplierId]?.rates[line.id];
      const contract = HISTORICAL_CONTRACTS[supplierId];
      if (hist !== undefined && contract) {
        price = hist;
        currency = "INR";
        basis = { per: 1, unit: line.uom };
        const confirmed = lastOf(ov, "confirm_historical");
        if (confirmed) cell.buyerDecision = `Last year's rate confirmed by ${confirmed.by}`;
        else {
          blocked = true;
          status = "NEEDS_REVIEW";
          reasons.push(`"Same as last year": resolved to ₹${hist} from buyer contract ${contract.contractRef} (valid to ${contract.validTo}); confirm before use`);
          cell.actions.push("confirm_historical");
        }
      } else {
        blocked = true;
        status = "NEEDS_REVIEW";
        reasons.push(`"Same as last year" but no prior-year rate on file`);
      }
    } else if (price === null) {
      blocked = true;
      status = "NEEDS_REVIEW";
      reasons.push(`Value unreadable or not stated${line_.notes ? `: ${line_.notes}` : ""}; ask the supplier`);
    }
    // Formula vs cached value
    if (line_.formulaCheck) {
      const pick = lastOf(ov, "pick_formula_value");
      if (pick) {
        if (pick.choice === "cached") {
          price = line_.formulaCheck.cached;
          basis = { per: 1, unit: line.uom };
        }
        cell.buyerDecision = `${pick.by} chose the ${pick.choice === "cached" ? "spreadsheet's cached value" : "recomputed formula value"}`;
      } else {
        blocked = true;
        status = "CONFLICTING";
        reasons.push(`Spreadsheet formula ${line_.formulaCheck.formula} recomputes to ${line_.formulaCheck.computed} but the file shows ${line_.formulaCheck.cached}; pick one`);
        cell.actions.push("pick_formula_value");
      }
    }
    if (opts.conflict && !accepted) {
      blocked = true;
      status = "CONFLICTING";
      reasons.push("Two documents give different values and neither says it supersedes the other");
    }
    if ((line_.flags ?? []).includes("duplicate_mapping") && !accepted) {
      blocked = true;
      status = "CONFLICTING";
      reasons.push("Line appears twice in the same document");
    }
    if (line_.isAlternative) {
      const ok = lastOf(ov, "accept_alternative");
      if (ok) {
        review.push(`Alternative spec accepted by ${ok.by}: ${ok.reason}`);
        cell.buyerDecision = `Alternative accepted by ${ok.by}`;
      } else {
        blocked = true;
        status = "NEEDS_REVIEW";
        reasons.push(`Alternative specification offered: ${line_.alternativeNote ?? "differs from RFQ"}; needs Quality approval`);
        cell.actions.push("accept_alternative");
      }
    }
    // Soft review conditions (caveat, not block)
    if (!accepted) {
      if (line_.evidence.status === "image_read") review.push("Read from a photo; not text-verifiable");
      if (line_.evidence.status === "not_found") review.push("Evidence quote not found in the source text");
      if (line_.evidence.status === "pdf_unverified") review.push("Evidence could not be matched to the PDF text layer");
      if (line_.evidence.status === "elsewhere") review.push(`Price text found only at ${line_.evidence.locator}, away from where the AI said it was; check it is the right line`);
      if (line_.flags?.includes("moq_not_in_source")) review.push(`Minimum order ${line_.moq?.toLocaleString("en-IN")} not found next to the price in the document`);
      if (line_.confidence !== "high") review.push(`Extraction confidence ${line_.confidence}${line_.notes ? ` (${line_.notes})` : ""}`);
    } else cell.buyerDecision = cell.buyerDecision ?? `Confirmed by ${accepted.by}`;
  }

  // Normalise (only if we have a number)
  if (price !== null) {
    const n = normalisePrice(price, currency, basis, line, state.fx, weightOv?.weightKgPerUnit);
    cell.formula = n.formula;
    cell.caveats.push(...n.caveats);
    if (n.blocked) {
      blocked = true;
      reasons.push(n.blocked);
      if (currency === "USD") cell.actions.push("approve_fx");
      if (n.blocked.includes("weight")) cell.actions.push("set_weight");
    } else {
      cell.inrPerUnit = n.inrPerUnit;
    }
    if (basis?.unit === "kg") cell.actions.push("set_weight");
  }
  cell.raw = { price, currency, basis: basis ? basisText({ basis } as ExtractedLine) : "basis not stated", priceSource };

  // Supplier-level caveats that affect comparability of every line
  const freight = m.terms?.freight ?? "not_stated";
  if (freight === "extra_actuals" || freight === "extra_fixed") cell.caveats.push(`Freight extra${freight === "extra_actuals" ? " at actuals" : ""}; not included in price`);
  if (freight === "not_stated") cell.caveats.push("Freight terms not stated");

  if (rejected) {
    blocked = true;
    reasons.unshift(`Rejected by ${rejected.by}: ${rejected.reason}`);
    cell.buyerDecision = `Rejected by ${rejected.by}`;
  }

  if (review.length && status === "VERIFIED") status = "NEEDS_REVIEW";
  cell.caveats.push(...review);
  // A minimum order above the RFQ quantity is a real constraint, not a footnote: this supplier can't be
  // awarded the line as specified. Shown first, on every screen, so a cheaper-looking price explains itself.
  if (cell.moq && cell.moq > line.qty && !blocked) {
    cell.moqConflict = true;
    cell.caveats.unshift(`Minimum order ${cell.moq.toLocaleString("en-IN")} is above the RFQ quantity ${line.qty.toLocaleString("en-IN")} ${line.uom}: not awardable as specified unless the buyer agrees to buy more or the supplier waives the MOQ`);
  }
  cell.status = blocked && status === "VERIFIED" ? "NEEDS_REVIEW" : status;
  cell.reasons = reasons;
  cell.comparability = blocked || cell.inrPerUnit === null ? "BLOCKED" : cell.caveats.length ? "PARTIALLY_COMPARABLE" : "COMPARABLE";
  if (cell.comparability !== "BLOCKED") cell.value = Math.round(cell.inrPerUnit! * line.qty * 100) / 100;
  if (accepted || corrected) {
    if (cell.comparability !== "BLOCKED" && cell.status === "NEEDS_REVIEW") cell.status = "VERIFIED";
  }
  if (!corrected) cell.actions.push("accept_value");
  cell.actions.push("correct_value", "reject_value", "draft_question");
  cell.actions = [...new Set(cell.actions)];
  return cell;
}

const PLAUSIBLE_LOW = 0.3;
const PLAUSIBLE_HIGH = 3;

function median(xs: number[]) {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Plausibility gate. A normalised price of ₹0, or one far from the other quotes for the same
 * line, is blocked: a wrong unit, weight or typo there would otherwise win the line.
 * The buyer can clear it only with an "accept value" made after the latest change to that value.
 */
function checkPlausibility(state: WorkspaceState, line: RfqLine, cells: Record<string, Cell>) {
  const priced = Object.values(cells).filter((c) => c.inrPerUnit !== null && c.comparability !== "BLOCKED");
  const weightAt = [...state.overrides].reverse().find((o) => o.kind === "set_weight" && o.rfqLineId === line.id)?.at ?? "";
  for (const c of priced) {
    const x = c.inrPerUnit!;
    const ov = ovFor(state.overrides, c.supplierId, line.id);
    const changedAt = [weightAt, lastOf(ov, "correct_value")?.at ?? ""].sort().pop()!;
    const acceptedAt = lastOf(ov, "accept_value")?.at ?? null;
    const cleared = acceptedAt !== null && acceptedAt > changedAt;
    let reason: string | null = null;
    if (x < 0.005) reason =`Normalised price is ₹0/${line.uom}; check the unit, weight or correction`;
    else if (!cleared) {
      const others = priced.filter((o) => o !== c).map((o) => o.inrPerUnit!);
      if (others.length >= 2) {
        const med = median(others);
        const ratio = x / med;
        if (ratio < PLAUSIBLE_LOW || ratio > PLAUSIBLE_HIGH)
          reason = `₹${x}/${line.uom} is ${ratio < 1 ? `${Math.round((1 - ratio) * 100)}% below` : `${ratio.toFixed(1)}× above`} the other quotes for this line (median ₹${Math.round(med * 100) / 100}); check the unit, weight or value, then accept it if it is right`;
      }
    }
    if (reason) {
      c.comparability = "BLOCKED";
      c.status = "NEEDS_REVIEW";
      c.value = null;
      c.reasons = [reason, ...c.reasons];
      if (!c.actions.includes("accept_value")) c.actions.unshift("accept_value");
    }
  }
}

export function compute(state: WorkspaceState): Computed {
  const merged = new Map<string, MergedSupplier>();
  for (const s of state.suppliers) merged.set(s.id, mergeSupplier(state.documents.filter((d) => d.supplierId === s.id), state.extractions));

  const lines = state.rfq.lines.map((line) => {
    const cells: Record<string, Cell> = {};
    const alternatives: Record<string, Cell> = {};
    for (const s of state.suppliers) {
      const m = merged.get(s.id)!;
      const ml = m.lines.get(line.id);
      const current = ml?.current ?? null;
      // If the only offer is an alternative, the main cell is "not quoted like-for-like".
      cells[s.id] = buildCell(state, m, s.id, line, current, { alternativeSlot: false, conflict: !!ml?.conflict });
      if (!current && ml?.alternative) {
        cells[s.id].reasons = [`Only an alternative specification was offered (see alternative)`];
      }
      if (ml?.alternative) alternatives[s.id] = buildCell(state, m, s.id, line, ml.alternative, { alternativeSlot: true, conflict: false });
    }
    return { line, cells, alternatives };
  });

  // When a buyer accepts an alternative, it takes the main slot for comparison.
  for (const row of lines) {
    for (const [sid, alt] of Object.entries(row.alternatives)) {
      if (alt.comparability !== "BLOCKED" && row.cells[sid].comparability === "BLOCKED" && !row.cells[sid].raw) row.cells[sid] = { ...alt, isAlternativeSlot: false };
    }
  }

  for (const row of lines) checkPlausibility(state, row.line, row.cells);

  const suppliers: SupplierSummary[] = state.suppliers.map((s) => {
    const m = merged.get(s.id)!;
    const qual = qualify(state.rfq, m, state.policy, state.overrides, s.id);
    const cells = lines.map((r) => r.cells[s.id]);
    const quoted = cells.filter((c) => c.raw).length;
    const comparable = cells.filter((c) => c.comparability === "COMPARABLE").length;
    const partial = cells.filter((c) => c.comparability === "PARTIALLY_COMPARABLE").length;
    const blocked = cells.filter((c) => c.comparability === "BLOCKED" && c.raw).length;
    const notQuoted = cells.filter((c) => !c.raw).length;
    const included = cells.filter((c) => c.comparability !== "BLOCKED");
    const comparableValue = Math.round(included.reduce((a, c) => a + (c.value ?? 0), 0));
    const freight = m.terms?.freight ?? "not_stated";
    const gst = m.terms?.gstNote ?? "";
    const gstAnomaly = /\b(12|18)\s*%/.test(gst) ? `GST stated as "${gst}"; GST on corrugated boxes (HSN 4819) is 5% since 22 Sep 2025` : null;
    const coverageLine = `₹${comparableValue.toLocaleString("en-IN")} across ${included.length}/30 lines · ${30 - included.length} excluded${freight === "extra_actuals" ? " · freight at actuals not included" : freight === "extra_fixed" ? " · fixed freight not included" : ""}${m.terms?.discounts.length ? " · conditional discount not applied" : ""}`;
    return {
      supplier: s,
      qualification: qual,
      coverage: { quoted, comparable, partial, blocked, notQuoted, alternatives: lines.filter((r) => r.alternatives[s.id]).length },
      comparableValue,
      linesIncluded: included.length,
      coverageLine,
      terms: m.terms,
      termsNotes: m.termsNotes,
      discounts: m.terms?.discounts ?? [],
      freight,
      documents: state.documents.filter((d) => d.supplierId === s.id).map((d) => ({ id: d.id, filename: d.filename, status: d.status, receivedAt: d.receivedAt, parentId: d.parentId, error: d.error })),
      supersessions: m.supersessions,
      suspicious: m.suspicious,
      processing: { pending: m.pendingDocs.length, failed: m.failedDocs.length },
      gstAnomaly,
    };
  });

  const exceptions: Exception[] = [];
  for (const row of lines) {
    for (const s of state.suppliers) {
      const c = row.cells[s.id];
      const alt = row.alternatives[s.id];
      if (c.raw && c.comparability === "BLOCKED") {
        exceptions.push({ id: `${s.id}/${row.line.id}`, severity: "blocking", supplierId: s.id, rfqLineId: row.line.id, type: c.status, title: `${s.name} · ${row.line.id}: ${c.reasons[0] ?? "blocked"}`, detail: c.reasons.join("; "), actions: c.actions });
      } else if (c.raw && c.status === "NEEDS_REVIEW") {
        exceptions.push({ id: `${s.id}/${row.line.id}`, severity: "review", supplierId: s.id, rfqLineId: row.line.id, type: "NEEDS_REVIEW", title: `${s.name} · ${row.line.id}: ${[...c.caveats].reverse().find((x) => !/^Freight|^Converted from USD at approved rate/.test(x)) ?? c.caveats[0] ?? "review"}`, detail: c.caveats.join("; "), actions: c.actions });
      }
      if (c.moqConflict)
        exceptions.push({ id: `${s.id}/${row.line.id}/moq`, severity: "review", supplierId: s.id, rfqLineId: row.line.id, type: "MOQ", title: `${s.name} · ${row.line.id}: minimum order ${c.moq!.toLocaleString("en-IN")} above RFQ quantity ${row.line.qty.toLocaleString("en-IN")}`, detail: `${c.caveats[0]}. Award scenarios pass over this quote. Ask the supplier to waive the MOQ if this price matters.`, actions: ["draft_question"] });
      if (alt && alt.comparability === "BLOCKED") {
        exceptions.push({ id: `${s.id}/${row.line.id}/alt`, severity: "blocking", supplierId: s.id, rfqLineId: row.line.id, type: "ALTERNATIVE", title: `${s.name} · ${row.line.id}: alternative specification offered`, detail: alt.reasons.join("; "), actions: alt.actions });
      }
    }
  }
  for (const sum of suppliers) {
    const sid = sum.supplier.id;
    const missing = lines.filter((r) => !r.cells[sid].raw).map((r) => r.line.id);
    if (missing.length && missing.length < 30) exceptions.push({ id: `${sid}/coverage`, severity: "info", supplierId: sid, type: "COVERAGE", title: `${sum.supplier.name} quoted ${30 - missing.length} of 30 lines`, detail: `Not quoted: ${missing.join(", ")}`, actions: ["draft_question"] });
    for (const c of sum.qualification.checks.filter((c) => c.mandatory && c.result !== "PASS"))
      exceptions.push({ id: `${sid}/${c.questionId}`, severity: c.result === "FAIL" ? "blocking" : "review", supplierId: sid, type: "QUALIFICATION", title: `${sum.supplier.name} · ${c.questionId} ${c.result}: ${c.reason}`, detail: c.question, actions: ["draft_question"] });
    for (const sus of sum.suspicious) exceptions.push({ id: `${sid}/suspicious/${sus.locator}`, severity: "review", supplierId: sid, type: "SECURITY", title: `${sum.supplier.name}: instruction-like text found in ${sus.filename} (ignored)`, detail: `"${sus.quote}"; ${sus.reason}`, actions: [] });
    for (const d of sum.discounts) exceptions.push({ id: `${sid}/discount/${d.pct}`, severity: "info", supplierId: sid, type: "CONDITIONAL_DISCOUNT", title: `${sum.supplier.name}: ${d.pct}% discount ${d.condition ? `if ${d.condition}` : ""}; not in base case`, detail: d.evidence.quote, actions: [] });
    if (sum.freight === "extra_actuals" || sum.freight === "extra_fixed") exceptions.push({ id: `${sid}/freight`, severity: "info", supplierId: sid, type: "FREIGHT", title: `${sum.supplier.name}: freight extra${sum.freight === "extra_actuals" ? " at actuals" : ""}; compare on quoted price; landed cost unknown`, detail: sum.terms?.freightNote ?? "", actions: ["draft_question"] });
    if (sum.gstAnomaly) exceptions.push({ id: `${sid}/gst`, severity: "info", supplierId: sid, type: "TERMS", title: `${sum.supplier.name}: stale GST rate`, detail: sum.gstAnomaly, actions: ["draft_question"] });
    for (const n of sum.termsNotes) exceptions.push({ id: `${sid}/terms/${n.slice(0, 20)}`, severity: "info", supplierId: sid, type: "TERMS", title: `${sum.supplier.name}: terms changed across documents`, detail: n, actions: [] });
    for (const d of sum.documents.filter((d) => d.status === "failed")) exceptions.push({ id: `${sid}/doc/${d.id}`, severity: "blocking", supplierId: sid, type: "EXTRACTION_FAILED", title: `${sum.supplier.name}: ${d.filename} failed to extract`, detail: d.error ?? "", actions: [] });
  }

  const fxApproved = state.fx.map((f) => ({ currency: f.currency, inrPerUnit: f.inrPerUnit, approvedBy: f.approvedBy, at: f.at, source: f.source }));
  const hashInput = JSON.stringify({
    cells: lines.map((r) => Object.values(r.cells).map((c) => [c.supplierId, c.rfqLineId, c.inrPerUnit, c.comparability, c.moq ?? null])),
    rfq: state.rfq.lines.map((l) => [l.id, l.qty]).concat([["months", state.rfq.deliveryMonths]]),
    qual: suppliers.map((s) => [s.supplier.id, s.qualification.status, s.qualification.capacityPerMonth, s.freight, s.discounts.map((d) => [d.pct, d.condition])]),
    fx: latestFx(state.fx, "USD")?.inrPerUnit ?? null,
  });
  return { lines, suppliers, exceptions, inputHash: createHash("sha256").update(hashInput).digest("hex").slice(0, 16), fxApproved };
}
