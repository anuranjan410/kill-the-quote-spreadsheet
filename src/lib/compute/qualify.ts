import type { Evidence, Override, Policy, Qualification, Rfq } from "../domain/types";
import { SUPPLIERS } from "../seed/suppliers";
import type { MergedSupplier } from "./merge";

export interface QualCheck {
  questionId: string;
  question: string;
  mandatory: boolean;
  result: Qualification | "INFO";
  answer: string | null;
  reason: string;
  evidence: Evidence | null;
  source: string | null;
  overriddenBy?: string;
}

export interface QualificationResult {
  status: Qualification;
  checks: QualCheck[];
  capacityPerMonth: number | null;
  leadTimeDays: number | null;
}

/** Parses "1,20,000 units", "80,000", "200000" etc. */
export function parseQuantity(s: string | null | undefined): number | null {
  if (!s) return null;
  const m = /(\d[\d,]*(?:\.\d+)?)\s*(lakh|lac)?/i.exec(s);
  if (!m) return null;
  let n = parseFloat(m[1].replace(/,/g, ""));
  if (m[2]) n *= 100000;
  return Number.isFinite(n) ? n : null;
}

const onRequest = (s: string) => /on request|upon request|if required|can be arranged/i.test(s);
// A "not" only counts as a refusal when it negates the commitment itself ("not certified", "do not accept"),
// not a side note ("certificate not attached", "basis date not stated").
const REFUSAL = /^\s*no\b|\b(?:not|never)\s+(?:iso\s+)?(?:certified|accept\w*|agree\w*|able|possible|provide\w*|offer\w*|available)\b|\b(?:do|does|did|will|can|could|would)\s*(?:not|n't)\b|\bcannot\b|\bcan't\b|\bunable\b|\bdeclin\w*|\bwon't\b/i;
const YES = /^\s*yes\b|\byes\b|\bcertified\b|\bwill provide\b|\baccept|\bok\b|\bokay\b|\bavailable\b|\bprovided\b|\bincluded\b|\bwith every\b|\bper sku\b|acceptable|agree/i;

export function answerPolarity(s: string): "yes" | "no" | "unclear" {
  if (/^\s*yes\b/i.test(s)) return "yes";
  if (REFUSAL.test(s)) return "no";
  return YES.test(s) ? "yes" : "unclear";
}
/** Lead time in days from free text: converts weeks/months, takes the slow end of a range, null without a unit. */
export function leadTimeDays(s: string | null | undefined): number | null {
  if (!s) return null;
  const m = /(\d{1,3})(?:\s*(?:-|–|to)\s*(\d{1,3}))?\s*(?:working\s+|calendar\s+)?(days?|wks?|weeks?|months?)\b/i.exec(s);
  if (!m) return null;
  const n = parseInt(m[2] ?? m[1], 10);
  const unit = m[3].toLowerCase();
  return unit.startsWith("w") ? n * 7 : unit.startsWith("m") ? n * 30 : n;
}

export function statedDays(s: string): number | null {
  const m = /(\d{1,3})\s*(?:-\s*)?days?\b/i.exec(s);
  return m ? parseInt(m[1], 10) : null;
}
const isNo = (s: string) => answerPolarity(s) === "no";
const isYes = (s: string) => answerPolarity(s) === "yes";

const COMPANY_WORDS = new Set(["pvt", "private", "ltd", "limited", "llp", "llc", "inc", "co", "company", "m", "s", "ms", "the"]);
const nameTokens = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ").filter((t) => t && !COMPANY_WORDS.has(t));

/**
 * A certificate has to belong to the supplier that sent it. Every significant word of the supplier's name must appear in the
 * holder named on the certificate. A holder that is not stated is not held against the supplier: nothing to compare.
 */
export function holderMatchesSupplier(holder: string | null | undefined, supplierName: string): boolean {
  if (!holder || !holder.trim()) return true;
  const have = new Set(nameTokens(holder));
  const need = nameTokens(supplierName);
  return need.length > 0 && need.every((t) => have.has(t));
}

export function qualify(rfq: Rfq, m: MergedSupplier, policy: Policy, overrides: Override[], supplierId: string): QualificationResult {
  const ans = (id: string) => m.answers.get(id) ?? null;
  const checks: QualCheck[] = [];
  const q = (id: string) => rfq.questions.find((x) => x.id === id)!;
  const push = (id: string, result: QualCheck["result"], reason: string, a = ans(id), evidence?: Evidence | null, source?: string | null) =>
    checks.push({ questionId: id, question: q(id).text, mandatory: q(id).mandatory, result, answer: a?.answer ?? null, reason, evidence: evidence ?? a?.evidence ?? null, source: source ?? a?.filename ?? null });

  // Q1 ISO 9001 + valid certificate on RFQ close date
  {
    const a = ans("Q1");
    const certs = m.certificates.filter((c) => /9001/.test(c.type));
    const supplierName = SUPPLIERS.find((x) => x.id === supplierId)?.name ?? "";
    const valid = certs.filter((c) => c.validUntil && c.validUntil >= rfq.closesAt);
    const foreign = valid.length > 0 && valid.every((c) => !holderMatchesSupplier(c.holder, supplierName));
    if (foreign) push("Q1", "NEEDS_REVIEW", `Certificate ${valid[0].certNumber ?? ""} is issued to "${valid[0].holder}", not to ${supplierName}`, a, valid[0].evidence, valid[0].filename);
    else if (!a && certs.length === 0) push("Q1", "NOT_STATED", "No answer and no certificate received");
    else if (a && isNo(a.answer)) push("Q1", "FAIL", "Supplier states no ISO 9001 certification");
    else if (valid.length) push("Q1", "PASS", `Certificate ${valid[0].certNumber ?? ""} valid until ${valid[0].validUntil}`, a, valid[0].evidence, valid[0].filename);
    else if (certs.length) {
      const c = certs[0];
      push("Q1", "FAIL", c.validUntil ? `Certificate ${c.certNumber ?? ""} expired on ${c.validUntil}, before RFQ close ${rfq.closesAt}` : "Certificate validity date not readable", a, c.evidence, c.filename);
    } else push("Q1", "NEEDS_REVIEW", "Supplier says certified but no certificate was attached");
  }
  // Q2 FSC (info)
  {
    const a = ans("Q2");
    push("Q2", "INFO", a ? (isNo(a.answer) ? "Not FSC certified" : "FSC stated") : "Not stated");
  }
  // Q3 BCT/ECT
  {
    const a = ans("Q3");
    if (!a) push("Q3", "NOT_STATED", "Not answered");
    else if (onRequest(a.answer)) push("Q3", "NEEDS_REVIEW", "Reports only 'on request' — RFQ asks for reports per SKU");
    else if (isNo(a.answer)) push("Q3", "FAIL", "Will not provide test reports");
    else if (isYes(a.answer)) push("Q3", "PASS", "Commits to BCT/ECT reports");
    else push("Q3", "NEEDS_REVIEW", "Answer unclear");
  }
  // Q4 capacity (info, feeds award)
  const capAns = ans("Q4");
  const capacityPerMonth = parseQuantity(capAns?.answer);
  push("Q4", "INFO", capacityPerMonth ? `${capacityPerMonth.toLocaleString("en-IN")} units/month used as capacity limit` : "Capacity not stated — no capacity limit can be checked");
  // Q5 lead time
  const ltAns = ans("Q5");
  const ltDays = leadTimeDays(ltAns?.answer) ?? m.terms?.leadTimeDays ?? null;
  if (ltDays === null) push("Q5", "NOT_STATED", "Lead time not stated");
  else if (ltDays <= policy.mandatoryLeadTimeMaxDays) push("Q5", "PASS", `${ltDays} days ≤ ${policy.mandatoryLeadTimeMaxDays}`, ltAns, ltAns?.evidence ?? m.terms?.freightEvidence ?? null);
  else push("Q5", "FAIL", `${ltDays} days > ${policy.mandatoryLeadTimeMaxDays}`);
  // Q6 payment terms
  {
    const a = ans("Q6");
    const days = (a ? statedDays(a.answer) : null) ?? m.terms?.paymentTermsDays ?? null;
    if (a && isNo(a.answer)) push("Q6", "FAIL", `Does not accept ${policy.requiredPaymentDays}-day terms`);
    else if (days !== null) push("Q6", days >= policy.requiredPaymentDays ? "PASS" : "FAIL", `Payment ${days} days stated`);
    else if (a && isYes(a.answer)) push("Q6", "PASS", "Accepts 60-day terms");
    else if (days !== null) push("Q6", days >= policy.requiredPaymentDays ? "PASS" : "FAIL", `Payment ${days} days stated in terms`);
    else push("Q6", "NOT_STATED", "Payment terms not stated");
  }
  for (const id of ["Q7", "Q8"]) {
    const a = ans(id);
    push(id, "INFO", a ? a.answer : "Not stated");
  }

  // Buyer overrides of individual answers (with reason, ledgered)
  for (const o of overrides) {
    if (o.kind !== "accept_answer" || o.supplierId !== supplierId) continue;
    const c = checks.find((x) => x.questionId === o.questionId);
    if (c) Object.assign(c, { result: o.result, overriddenBy: `${o.by}: ${o.reason}` });
  }

  const mand = checks.filter((c) => c.mandatory);
  const status: Qualification = mand.some((c) => c.result === "FAIL") ? "FAIL" : mand.some((c) => c.result !== "PASS") ? "NEEDS_REVIEW" : "PASS";
  return { status, checks, capacityPerMonth, leadTimeDays: ltDays };
}
