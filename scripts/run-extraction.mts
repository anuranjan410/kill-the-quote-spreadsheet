// Runs real Claude extraction on every inbox document using the local store, like the UI's "Process all".
// Usage: npx tsx scripts/run-extraction.mts [--force] [--only=<supplierId>]
import "dotenv/config";
import { compute } from "../src/lib/compute/index.js";
import { claimDocument, processDocument } from "../src/lib/workspace/process.js";
import { getMeta, getState } from "../src/lib/workspace/state.js";

const force = process.argv.includes("--force");
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7);

for (let round = 0; round < 3; round++) {
  const meta = await getMeta();
  const todo = meta.documents.filter((d) => (!only || d.supplierId === only) && (force || d.status !== "extracted"));
  if (!todo.length) break;
  console.log(`Round ${round + 1}: ${todo.map((d) => d.filename).join(", ")}`);
  await Promise.all(
    todo.map(async (d) => {
      if (!(await claimDocument(d.id, force))) return;
      const t = Date.now();
      await processDocument(d.id, { useCache: !force });
      const after = (await getMeta()).documents.find((x) => x.id === d.id)!;
      console.log(`  ${d.filename}: ${after.status} in ${((Date.now() - t) / 1000).toFixed(1)}s ${after.error ?? ""}`);
    }),
  );
  if (round === 0 && force) break;
}

const c = compute(await getState());
for (const s of c.suppliers) {
  console.log(`${s.supplier.id}: qual=${s.qualification.status} | ${s.coverageLine} | comparable=${s.coverage.comparable} partial=${s.coverage.partial} blocked=${s.coverage.blocked} notQuoted=${s.coverage.notQuoted}`);
}
console.log(`Exceptions: ${c.exceptions.length} (${c.exceptions.filter((e) => e.severity === "blocking").length} blocking)`);
for (const e of c.exceptions.slice(0, 60)) console.log(`  [${e.severity}] ${e.title}`);
