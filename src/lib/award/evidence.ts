import type { Computed } from "../compute";

export interface Level {
  lines: number;
  value: number;
  ids: string[];
}
export interface EvidenceLevels {
  /** Code found the number in the supplier's document where the AI said. */
  code: Level;
  /** A person accepted, corrected or confirmed the value (the reason is in the ledger). */
  person: Level;
  /** Nobody and nothing has confirmed it: a photo reading, or text code could not find. */
  aiOnly: Level;
  total: number;
}

/** For the approver: how much of the award's value rests on each kind of evidence. Pure. */
export function evidenceLevels(allocation: { rfqLineId: string; supplierId: string; value: number }[], c: Computed): EvidenceLevels {
  const empty = (): Level => ({ lines: 0, value: 0, ids: [] });
  const out: EvidenceLevels = { code: empty(), person: empty(), aiOnly: empty(), total: 0 };
  for (const a of allocation) {
    const row = c.lines.find((r) => r.line.id === a.rfqLineId);
    const cell = row?.cells[a.supplierId] ?? row?.alternatives[a.supplierId] ?? null;
    const s = cell?.evidence?.status;
    const level = cell?.buyerDecision ? out.person : s === "matched" || s === "relocated" ? out.code : out.aiOnly;
    level.lines++;
    level.value += a.value;
    level.ids.push(a.rfqLineId);
    out.total += a.value;
  }
  return out;
}

export interface EvidenceGate {
  /** Awarded lines whose price quote was never found in the supplier's document. Cannot be submitted. */
  blocked: string[];
  /** Awarded lines resting on a photo reading, an unmatched PDF or a misplaced quote. The buyer must acknowledge them. */
  needsAck: string[];
}

/** What stops, or needs a person's yes, before an award is filed. A value a person accepted or corrected counts as confirmed. Pure. */
export function evidenceGate(allocation: { rfqLineId: string; supplierId: string }[], c: Computed): EvidenceGate {
  const out: EvidenceGate = { blocked: [], needsAck: [] };
  for (const a of allocation) {
    const row = c.lines.find((r) => r.line.id === a.rfqLineId);
    const cell = row?.cells[a.supplierId] ?? row?.alternatives[a.supplierId] ?? null;
    if (!cell || cell.buyerDecision) continue;
    const s = cell.evidence?.status;
    if (s === "not_found") out.blocked.push(a.rfqLineId);
    else if (s === "image_read" || s === "pdf_unverified" || s === "elsewhere") out.needsAck.push(a.rfqLineId);
  }
  return out;
}
