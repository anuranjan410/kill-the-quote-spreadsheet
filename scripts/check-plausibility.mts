// Lists every cell the plausibility gate blocks on a freshly processed demo workspace (cache only, no model calls).
import { freshWorkspace } from "../tests/helpers/fresh-workspace";
import { getState } from "../src/lib/workspace/state";
import { compute } from "../src/lib/compute";

await freshWorkspace();
const c = compute(await getState());
let n = 0;
for (const r of c.lines)
  for (const [sid, cell] of Object.entries(r.cells))
    if (/other quotes|₹0\//.test(cell.reasons.join(" "))) {
      n++;
      console.log(r.line.id, sid, cell.reasons[0]);
    }
console.log(`flagged ${n}; lines ${c.lines.length}; suppliers ${c.suppliers.map((s) => `${s.supplier.id}:${s.linesIncluded}`).join(" ")}`);
