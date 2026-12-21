// The analyst cites sources as [S:supplier], [S:supplier/L07] or [S:supplier/Q3]. Code checks each one against
// the live data before it becomes clickable, so a made-up citation shows as "not found" instead of looking trustworthy.

export type Citation =
  | { kind: "cell"; supplierId: string; lineId: string }
  | { kind: "question"; supplierId: string; questionId: string }
  | { kind: "supplier"; supplierId: string }
  | { kind: "not_found"; raw: string };

export interface CitationData {
  supplierIds: string[];
  lineIds: string[];
  questionIds: string[];
  /** The supplier has a cell (quoted or not) for this line in the comparison. */
  hasCell: (supplierId: string, lineId: string) => boolean;
}

export const CITATION_RE = /\[S:[^\]]+\]/;

export function resolveCitation(token: string, d: CitationData): Citation | null {
  const m = /^\[S:([a-z0-9_-]+)(?:\/(L\d+|Q\d+))?\]$/i.exec(token.trim());
  if (!m) return CITATION_RE.test(token) ? { kind: "not_found", raw: token } : null;
  const supplierId = m[1].toLowerCase();
  const ref = m[2]?.toUpperCase();
  const miss = { kind: "not_found" as const, raw: token };
  if (!d.supplierIds.includes(supplierId)) return miss;
  if (!ref) return { kind: "supplier", supplierId };
  if (ref.startsWith("L")) return d.lineIds.includes(ref) && d.hasCell(supplierId, ref) ? { kind: "cell", supplierId, lineId: ref } : miss;
  return d.questionIds.includes(ref) ? { kind: "question", supplierId, questionId: ref } : miss;
}
