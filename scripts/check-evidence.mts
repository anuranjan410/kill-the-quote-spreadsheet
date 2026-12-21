// Counts evidence statuses and the new verifier signals on a freshly processed demo workspace (cache only, no model calls).
import { freshWorkspace } from "../tests/helpers/fresh-workspace";
import { getState } from "../src/lib/workspace/state";
import { compute } from "../src/lib/compute";

await freshWorkspace();
const s = await getState();
const counts: Record<string, number> = {};
const notes: string[] = [];
for (const x of Object.values(s.extractions)) {
  for (const l of x.lines) {
    counts[l.evidence.status] = (counts[l.evidence.status] ?? 0) + 1;
    if (l.evidence.status === "elsewhere") notes.push(`elsewhere  ${x.supplierId} ${l.rfqLineId} quote="${l.evidence.quote}" at ${l.evidence.locator}`);
    if (l.flags?.includes("moq_not_in_source")) notes.push(`moq        ${x.supplierId} ${l.rfqLineId} moq=${l.moq} at ${l.evidence.locator}`);
  }
  for (const d of x.terms?.discounts ?? []) {
    counts[`discount:${d.evidence.status}`] = (counts[`discount:${d.evidence.status}`] ?? 0) + 1;
    if (d.evidence.status !== "matched") notes.push(`discount   ${x.supplierId} ${d.pct}% ${d.evidence.status} quote="${d.evidence.quote}"`);
  }
}
console.log(counts);
console.log(notes.join("\n"));
const c = compute(s);
console.log(`statuses: ${JSON.stringify(c.lines.flatMap((r) => Object.values(r.cells).map((x) => x.status)).reduce<Record<string, number>>((a, k) => ((a[k] = (a[k] ?? 0) + 1), a), {}))}`);
