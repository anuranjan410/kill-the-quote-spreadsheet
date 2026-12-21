import type { Computed } from "../compute";
import type { AwardRecord } from "../domain/types";

/**
 * Has the comparison moved since this award was frozen? Returns null when nothing changed, otherwise a plain
 * sentence naming the awarded lines whose price or status is no longer what was signed. Applies to approved
 * awards too: an approval stays on record, but finance must see that the numbers behind it have moved.
 */
export function awardDrift(a: AwardRecord, c: Computed): string | null {
  if (a.inputHash === c.inputHash) return null;
  const moved: string[] = [];
  for (const al of a.allocation) {
    const cell = c.lines.find((l) => l.line.id === al.rfqLineId)?.cells[al.supplierId];
    if (!cell || cell.comparability === "BLOCKED") moved.push(`${al.rfqLineId} (now blocked)`);
    else if (Math.abs((cell.inrPerUnit ?? 0) - al.inrPerUnit) > 0.005) moved.push(`${al.rfqLineId} (₹${al.inrPerUnit} → ₹${cell.inrPerUnit})`);
  }
  const when = a.status === "APPROVED" ? "approval" : "submission";
  return moved.length
    ? `The data changed after ${when}: ${moved.join(", ")}.`
    : `The data changed after ${when} (other lines or rates moved; the awarded lines' prices are unchanged). Re-run the scenario to check.`;
}
