// Generates all supplier documents, the inbox manifest and the golden truth.
// Run: npm run generate:data
import path from "node:path";
import { DOCS_DIR, FX_USD_INR, RFQ, RFQ_LINES, TRUTH_DIR, choosePrices, r2, winners, writeOut } from "./common.mjs";
import { buildNorthstar } from "./northstar.mjs";
import { buildPrimecorr } from "./primecorr.mjs";
import { buildEcoboard } from "./ecoboard.mjs";
import { buildMetropack } from "./metropack.mjs";
import { buildZenith } from "./zenith.mjs";

const { seed, table } = choosePrices();
console.log(`price seed: ${seed}`);

const builds = [
  await buildNorthstar(table),
  await buildPrimecorr(table),
  await buildEcoboard(table),
  await buildMetropack(table),
  await buildZenith(table),
];

const manifest = builds.flatMap((b) => b.manifest).sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
writeOut(path.join(DOCS_DIR, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");

const totals: Record<string, { inrTotal: number; linesQuoted: number; likeForLikeInrTotal: number }> = {};
for (const b of builds) {
  let total = 0, l4l = 0, n = 0;
  for (const l of RFQ_LINES) {
    const f = b.truth.final[l.id];
    if (!f) continue;
    n++;
    total += f.inrPerRfqUnit * l.qty;
    if (!f.isAlternative) l4l += f.inrPerRfqUnit * l.qty;
  }
  totals[b.truth.supplierId] = { inrTotal: r2(total), linesQuoted: n, likeForLikeInrTotal: r2(l4l) };
}
const w = winners(table);
const winCounts: Record<string, number> = {};
Object.values(w).forEach((s) => (winCounts[s] = (winCounts[s] ?? 0) + 1));

const truth = {
  _warning: "EVALUATION ONLY. The application must never import or read this folder.",
  rfqId: RFQ.id,
  rfqClosesAt: RFQ.closesAt,
  generator: { script: "scripts/generate/index.mts", priceSeed: seed, fxUsdInrReference: FX_USD_INR },
  pricingModel:
    "base = weightKgPerUnit x INR/kg by ply (3:62, 5:56, 7:52); L09 +3.50, L25 +2.80, die-cut (L10,L11,L12,L24) x1.08, L30 +12, partitions (L15,L16) x1.15; supplier = base x factor x (1 +/- 6%); factors northstar 1.00, primecorr 0.92, ecoboard 0.96, metropack 0.94 (USD @84.6), zenith 0.97.",
  summary: {
    eventTotalsInrExGst: totals,
    finalWinnersAmongNorthstarEcoboardZenith: { perLine: w, counts: winCounts, note: "EcoBoard L30 alternative and missing lines excluded from wins." },
  },
  suppliers: Object.fromEntries(builds.map((b) => [b.truth.supplierId, b.truth])),
  planted: builds.flatMap((b) => b.truth.planted.map((p) => ({ supplierId: b.truth.supplierId, edge: p }))),
};
writeOut(path.join(TRUTH_DIR, "truth.json"), JSON.stringify(truth, null, 2) + "\n");

console.log(JSON.stringify({ totals, winCounts }, null, 2));
console.log(`wrote ${manifest.length} manifest entries`);
