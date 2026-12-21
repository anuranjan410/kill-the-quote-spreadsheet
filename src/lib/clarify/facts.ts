import type { Computed } from "../compute";

export interface ClarificationFact {
  n: number;
  line?: string;
  issue: string;
  theirDocument?: string | null;
  reference?: string;
  whatTheyWrote?: string;
}

/**
 * Builds the facts sent to the model for a clarification email to ONE supplier.
 * Only that supplier's own exceptions and evidence are included, so no competitor data can leak into the email.
 * Exception ids belonging to other suppliers are ignored.
 */
export function clarificationFacts(computed: Computed, supplierId: string, exceptionIds: string[]): ClarificationFact[] {
  const issues = computed.exceptions.filter((e) => e.supplierId === supplierId && exceptionIds.includes(e.id));
  return issues.map((e, i) => {
    const row = e.rfqLineId ? computed.lines.find((r) => r.line.id === e.rfqLineId) : null;
    const cell = row?.cells[supplierId];
    return {
      n: i + 1,
      line: row ? `${row.line.id} ${row.line.description} ${row.line.dimsMm ?? ""}`.trim() : undefined,
      issue: `${e.title}. ${e.detail}`.trim(),
      theirDocument: cell?.sourceFile,
      reference: cell?.evidence?.locator,
      whatTheyWrote: cell?.evidence?.quote,
    };
  });
}
