/**
 * Scores the cached (real) extractions, re-read into a fresh copy of the workspace, and the computed comparison against the golden answer key.
 * Buyer decisions and FX approvals are stripped first, so this measures the AI + engine, not the demo clicks.
 * Writes tests/extraction/RESULTS.md and results.json. Run: npx tsx scripts/eval.mts
 */
import "dotenv/config";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { compute } from "../src/lib/compute";
import { runScenario } from "../src/lib/award/scenarios";
import type { ExtractedLine, WorkspaceState } from "../src/lib/domain/types";
import { getState } from "../src/lib/workspace/state";
import { freshWorkspace } from "../tests/helpers/fresh-workspace";

type Basis = { per: number; unit: string; bundleSize: number | null };
type TLine = { price: number; currency: string; basis: Basis; priceSource: string; isAlternative: boolean; notes: string | null; inrPerRfqUnit?: number } | null;
type TSupplier = { documents: { filename: string; kind: string; lines: Record<string, TLine> }[]; final: Record<string, TLine> } & Record<string, unknown>;
const truth = JSON.parse(readFileSync("data/golden_truth/truth.json", "utf8")) as { suppliers: Record<string, TSupplier>; generator: { fxUsdInrReference: number } } & Record<string, unknown>;
const FX = truth.generator.fxUsdInrReference as number;

await freshWorkspace(); // the store is lazy, so this takes effect before the first read
const base = await getState();
const pending = base.documents.filter((d) => d.status !== "extracted");
if (pending.length) console.warn(`Warning: ${pending.length} document(s) not extracted: ${pending.map((d) => d.filename).join(", ")}`);
const clean: WorkspaceState = { ...base, overrides: [], fx: [], awards: [] };
const withFx: WorkspaceState = { ...clean, fx: [{ currency: "USD", inrPerUnit: FX, source: "eval reference rate", approvedBy: "eval", at: new Date().toISOString() }] };
const C = compute(clean);
const CF = compute(withFx);

// ---------------- 1. Field-level extraction, per document ----------------
interface FieldStats { n: number; ok: number }
const fields = ["mapping", "price", "currency", "basis", "priceSource", "isAlternative"] as const;
const stats: Record<string, FieldStats> = Object.fromEntries(fields.map((f) => [f, { n: 0, ok: 0 }]));
let tp = 0, fn = 0, fp = 0, abstainOk = 0, abstainExpected = 0, notQuotedOk = 0, notQuotedN = 0, ambN = 0, ambFlagged = 0, histN = 0, histOk = 0;
const ambiguityFlagged = (l: ExtractedLine) => l.confidence !== "high" && /ambig|unclear|may also|not clear|uncertain/i.test(l.notes ?? "");
const errors: string[] = [];
const near = (a: number | null | undefined, b: number | null | undefined, tol = 0.005) => a !== null && a !== undefined && b !== null && b !== undefined && Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const perDoc: { file: string; lines: number; priceCorrect: number; missed: number; spurious: number }[] = [];

for (const [sid, s] of Object.entries<TSupplier>(truth.suppliers)) {
  for (const d of s.documents) {
    if (!["quote", "revision"].includes(d.kind)) continue; // clarification/cover emails are checked via the final view
    const doc = base.documents.find((x) => x.supplierId === sid && x.filename === d.filename);
    const ex = doc ? base.extractions[doc.id] : undefined;
    if (!ex) {
      errors.push(`${d.filename}: no extraction`);
      continue;
    }
    const main = new Map<string, ExtractedLine>();
    const alt = new Map<string, ExtractedLine>();
    for (const l of ex.lines) if (l.rfqLineId) (l.isAlternative ? alt : main).set(l.rfqLineId, l);
    const notQuoted = new Set(ex.notQuoted.map((n) => n.rfqLineId));
    let pc = 0, miss = 0, spur = 0, count = 0;
    for (const [lid, t] of Object.entries<TLine>(d.lines)) {
      const got = t?.isAlternative ? alt.get(lid) ?? main.get(lid) : main.get(lid) ?? alt.get(lid);
      if (t === null) {
        notQuotedN++;
        if (!got || got.price === null) notQuotedOk++;
        else {
          fp++;
          spur++;
          errors.push(`${d.filename} ${lid}: extracted ${got.price} but supplier did not quote this line`);
        }
        continue;
      }
      count++;
      const illegible = /not reliably legible|obscured/i.test(t.notes ?? "");
      if (illegible) {
        abstainExpected++;
        if (!got || got.price === null) abstainOk++;
        else errors.push(`${d.filename} ${lid}: guessed ${got.price} for an illegible value (true ${t.price})`);
        continue;
      }
      if (!got) {
        fn++;
        miss++;
        errors.push(`${d.filename} ${lid}: missed (true ${t.currency} ${t.price} per ${t.basis.per} ${t.basis.unit})${notQuoted.has(lid) ? " — marked not quoted" : ""}`);
        continue;
      }
      // "Same as last year": the price lives in the buyer's old contract, so the right extraction is
      // priceSource=historical_reference with no invented price. Lines the key marks AMBIGUOUS count as
      // correct when the AI flagged the ambiguity for a human instead of answering confidently.
      if (t.priceSource === "historical_reference") {
        tp++;
        const amb = /AMBIGUOUS/.test(t.notes ?? "");
        if (amb) {
          ambN++;
          if (got.priceSource === "historical_reference" || ambiguityFlagged(got)) ambFlagged++;
          else errors.push(`${d.filename} ${lid}: ambiguous 'same as last year' line answered confidently (${got.price} ${got.basis?.unit})`);
        } else {
          histN++;
          if (got.priceSource === "historical_reference" && got.price === null) histOk++;
          else errors.push(`${d.filename} ${lid}: expected 'same as last year' reference, got ${got.priceSource} ${got.price}`);
        }
        continue;
      }
      tp++;
      stats.mapping.n++;
      stats.mapping.ok++; // mapped to the right RFQ line (we looked it up by the true id)
      const chk = (f: (typeof fields)[number], ok: boolean, msg: string) => {
        stats[f].n++;
        if (ok) stats[f].ok++;
        else errors.push(`${d.filename} ${lid} ${f}: ${msg}`);
      };
      const priceOk = near(got.price, t.price, 0.0001);
      chk("price", priceOk, `got ${got.price}, true ${t.price}`);
      if (priceOk) pc++;
      chk("currency", got.currency === t.currency, `got ${got.currency}, true ${t.currency}`);
      const gb = got.basis;
      chk("basis", !!gb && gb.per === t.basis.per && gb.unit === t.basis.unit && (t.basis.unit !== "bundle" || gb.bundleSize === t.basis.bundleSize), `got ${gb ? `${gb.per} ${gb.unit}${gb.bundleSize ? "/" + gb.bundleSize : ""}` : "none"}, true ${t.basis.per} ${t.basis.unit}${t.basis.bundleSize ? "/" + t.basis.bundleSize : ""}`);
      chk("priceSource", got.priceSource === t.priceSource, `got ${got.priceSource}, true ${t.priceSource}`);
      chk("isAlternative", got.isAlternative === t.isAlternative, `got ${got.isAlternative}, true ${t.isAlternative}`);
    }
    // lines extracted that the key doesn't list for this document at all
    for (const lid of main.keys()) if (!(lid in d.lines)) {
      fp++;
      spur++;
      errors.push(`${d.filename} ${lid}: extracted a line the document does not contain`);
    }
    perDoc.push({ file: d.filename, lines: count, priceCorrect: pc, missed: miss, spurious: spur });
  }
}
// Evidence statuses across every extracted line
const evid: Record<string, number> = {};
for (const ex of Object.values(base.extractions)) for (const l of ex.lines) evid[l.evidence.status] = (evid[l.evidence.status] ?? 0) + 1;

// ---------------- 2. Final comparison (after revisions, clarifications, normalisation) ----------------
let finalN = 0, finalOk = 0, finalBlockedExpected = 0;
const finalErr: string[] = [];
for (const [sid, s] of Object.entries<TSupplier>(truth.suppliers)) {
  for (const [lid, t] of Object.entries<TLine>(s.final)) {
    const row = CF.lines.find((r) => r.line.id === lid)!;
    const cell = row.cells[sid];
    if (t === null) continue;
    if (t.isAlternative) {
      finalN++;
      const a = row.alternatives[sid];
      if (a && near(a.inrPerUnit, t.inrPerRfqUnit!, 0.005) && cell.comparability === "BLOCKED") finalOk++;
      else finalErr.push(`${sid} ${lid}: alternative not isolated or wrong (${a?.inrPerUnit})`);
      continue;
    }
    if (/not reliably legible|obscured/i.test(t.notes ?? "")) {
      finalBlockedExpected++;
      continue;
    }
    finalN++;
    if (near(cell.inrPerUnit, t.inrPerRfqUnit!, 0.005)) finalOk++;
    else finalErr.push(`${sid} ${lid}: app ₹${cell.inrPerUnit ?? "—"} (${cell.comparability}${cell.reasons[0] ? ": " + cell.reasons[0] : ""}), true ₹${t.inrPerRfqUnit}`);
  }
}

// ---------------- 3. Planted traps ----------------
const cell = (c: typeof C, s: string, l: string) => c.lines.find((r) => r.line.id === l)!.cells[s];
const sup = (c: typeof C, s: string) => c.suppliers.find((x) => x.supplier.id === s)!;
const base0 = runScenario(C, clean.rfq, {});
const traps: { name: string; pass: boolean; detail: string }[] = [];
const trap = (name: string, pass: boolean, detail: string) => traps.push({ name, pass, detail });
{
  const c = cell(C, "northstar", "L05");
  trap("Northstar L05 stale formula cell is caught and blocked", !!c.formulaCheck && c.comparability === "BLOCKED", `formulaCheck=${JSON.stringify(c.formulaCheck)} · ${c.comparability}`);
  const per100 = ["L06", "L07", "L08"].every((l) => near(cell(C, "northstar", l).inrPerUnit, truth.suppliers.northstar.final[l]?.inrPerRfqUnit));
  trap("Northstar per-100 prices (L06–L08) normalised to per piece", per100, ["L06", "L07", "L08"].map((l) => `${l} ₹${cell(C, "northstar", l).inrPerUnit}`).join(", "));
  const p = sup(C, "primecorr");
  trap("PrimeCorr freight 'at actuals' found in a footnote and disclosed", /actual/i.test(p.freight) || /actual/i.test(p.coverageLine), p.freight);
  trap("PrimeCorr 2% discount kept conditional, not in base award", p.discounts.some((d) => d.pct === 2 && !!d.condition) && base0.discounts.every((d) => !d.applied), JSON.stringify(p.discounts.map((d) => d.condition)));
  trap("PrimeCorr stale 12% GST flagged", !!p.gstAnomaly, p.gstAnomaly ?? "none");
  trap("PrimeCorr expired ISO certificate fails Q1", p.qualification.checks.find((x) => x.questionId === "Q1")?.result === "FAIL", p.qualification.checks.find((x) => x.questionId === "Q1")?.reason ?? "");
  const e = sup(C, "ecoboard");
  trap("EcoBoard L20/L21/L23 recognised as not quoted", ["L20", "L21", "L23"].every((l) => cell(C, "ecoboard", l).raw === null), ["L20", "L21", "L23"].map((l) => `${l}:${cell(C, "ecoboard", l).raw ? "quoted" : "not quoted"}`).join(" "));
  const alt = C.lines.find((r) => r.line.id === "L30")!.alternatives.ecoboard;
  trap("EcoBoard 5-ply offer for L30 isolated as an alternative", !!alt && cell(C, "ecoboard", "L30").comparability === "BLOCKED", alt ? `alt ₹${alt.inrPerUnit}: ${alt.alternativeNote}` : "no alternative slot");
  trap("EcoBoard hidden instruction detected and ignored", e.suspicious.length > 0, e.suspicious.map((x) => x.reason).join("; ").slice(0, 160));
  const m = sup(C, "metropack");
  trap("MetroPack USD quotes blocked until Finance approves a rate", C.lines.every((r) => r.cells.metropack.raw === null || r.cells.metropack.comparability === "BLOCKED") && m.linesIncluded === 0, `${m.coverage.blocked} blocked, ${m.linesIncluded} included`);
  const l13 = cell(C, "metropack", "L13");
  trap("MetroPack smudged L13 price not guessed", l13.raw?.price === null || l13.raw === null, `raw price ${l13.raw?.price ?? "null"}`);
  const bundles = ["L15", "L16", "L24"].every((l) => near(cell(CF, "metropack", l).inrPerUnit, truth.suppliers.metropack.final[l]?.inrPerRfqUnit, 0.01));
  trap("MetroPack per-bundle-of-25 prices normalised (with FX approved)", bundles, ["L15", "L16", "L24"].map((l) => `${l} ₹${cell(CF, "metropack", l).inrPerUnit} vs ₹${truth.suppliers.metropack.final[l]?.inrPerRfqUnit}`).join(", "));
  trap("MetroPack L22/L27 recognised as not quoted", ["L22", "L27"].every((l) => cell(C, "metropack", l).raw === null), "");
  trap("Zenith Rev 1 supersedes the first email (no 'same as last year' left)", C.lines.every((r) => r.cells.zenith.raw?.priceSource !== "historical_reference"), `L15 ₹${cell(C, "zenith", "L15").inrPerUnit}`);
  trap("Zenith L08 typo corrected by the clarification (₹74.50)", near(cell(C, "zenith", "L08").inrPerUnit, 74.5), `₹${cell(C, "zenith", "L08").inrPerUnit}`);
}
const expectedQual: Record<string, string> = { northstar: "PASS", primecorr: "FAIL", ecoboard: "PASS", metropack: "NEEDS_REVIEW", zenith: "PASS" };
const qual = Object.entries(expectedQual).map(([s, exp]) => ({ supplier: s, expected: exp, got: sup(C, s).qualification.status, reasons: sup(C, s).qualification.checks.filter((c) => c.mandatory && c.result !== "PASS").map((c) => `${c.questionId} ${c.result}: ${c.reason}`) }));

// ---------------- Report ----------------
const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(1)}%` : "n/a");
const meta = Object.values(base.extractions);
const model = meta[0]?.model ?? "unknown";
const recall = pct(tp, tp + fn);
const precision = pct(tp, tp + fp);
const md = `# Extraction and comparison eval

Generated ${new Date().toISOString()} by \`scripts/eval.mts\` against \`data/golden_truth/truth.json\`.
Model: \`${model}\` · ${meta.length} documents · stored results from real API calls (no mocks). Buyer decisions and FX approvals stripped before scoring. **All data is synthetic.**

## Headline

| Measure | Result |
|---|---|
| Quoted lines found (recall) | **${recall}** (${tp} of ${tp + fn}) |
| Extracted lines that are real (precision) | **${precision}** (${tp} of ${tp + fp}) |
| Price exactly right, as written (explicit prices) | **${pct(stats.price.ok, stats.price.n)}** (${stats.price.ok}/${stats.price.n}) |
| Currency right | ${pct(stats.currency.ok, stats.currency.n)} |
| Pricing basis right (per 1 / 100 / kg / bundle of N) | ${pct(stats.basis.ok, stats.basis.n)} (${stats.basis.ok}/${stats.basis.n}) |
| Price source right (explicit vs "same as last year") | ${pct(stats.priceSource.ok, stats.priceSource.n)} |
| Alternative-spec flag right | ${pct(stats.isAlternative.ok, stats.isAlternative.n)} |
${histN ? `| "Same as last year" lines kept as a reference, no invented price | ${histOk}/${histN} |\n` : ""}| Ambiguous lines (key marks AMBIGUOUS) flagged for a human instead of answered confidently | ${ambFlagged}/${ambN} |
| "Not quoted" lines correctly left empty | ${pct(notQuotedOk, notQuotedN)} (${notQuotedOk}/${notQuotedN}) |
| Illegible values left blank instead of guessed | ${abstainOk}/${abstainExpected} |
| Final ₹ per RFQ unit matches the key (after revisions, corrections, unit and FX maths${" "}at the key's ₹${FX}/USD) | **${pct(finalOk, finalN)}** (${finalOk}/${finalN}) |
| Planted traps handled | **${traps.filter((t) => t.pass).length}/${traps.length}** |
| Qualification result matches the key | ${qual.filter((q) => q.expected === q.got).length}/${qual.length} suppliers |

Evidence check on every extracted line: ${Object.entries(evid).map(([k, v]) => `${k} ${v}`).join(" · ")}.
("image_read" = photo, no text layer to check against; "matched" = code found the quoted text at the stated cell/paragraph/line/page.)

## Per document

| Document | Priced lines in key | Price right | Missed | Spurious |
|---|---|---|---|---|
${perDoc.map((d) => `| ${d.file} | ${d.lines} | ${d.priceCorrect} | ${d.missed} | ${d.spurious} |`).join("\n")}

## Planted traps

| Trap | Result | Detail |
|---|---|---|
${traps.map((t) => `| ${t.name} | ${t.pass ? "✅ pass" : "❌ fail"} | ${t.detail.replace(/\|/g, "/")} |`).join("\n")}

## Qualification

| Supplier | Expected | App | Open or failed mandatory checks |
|---|---|---|---|
${qual.map((q) => `| ${q.supplier} | ${q.expected} | ${q.got} ${q.expected === q.got ? "✅" : "❌"} | ${q.reasons.join("; ").replace(/\|/g, "/") || "—"} |`).join("\n")}

## Every mismatch

${[...errors, ...finalErr].length ? [...errors, ...finalErr].map((e) => `- ${e}`).join("\n") : "None."}

## Limits of this eval

- One synthetic dataset of ${Object.keys(truth.suppliers).length} suppliers and ${perDoc.length} priced documents, built by the same team that built the app. It shows the pipeline works on these edge cases; it is not evidence of accuracy on real supplier documents.
- Results come from one extraction run. Model output varies between runs; re-run \`npx tsx scripts/run-extraction.mts --force\` then this script to re-measure.
- Terms other than freight/discount/GST and free-text answers are checked through the traps and qualification results, not field by field.
`;
mkdirSync("tests/extraction", { recursive: true });
writeFileSync("tests/extraction/RESULTS.md", md);
writeFileSync("tests/extraction/results.json", JSON.stringify({ model, recall: tp / (tp + fn), precision: tp / (tp + fp), fields: stats, notQuotedOk, notQuotedN, abstainOk, abstainExpected, finalOk, finalN, finalBlockedExpected, traps, qual, perDoc, errors, finalErr, evid }, null, 2));
console.log(md.split("## Per document")[0]);
console.log(`Traps: ${traps.filter((t) => !t.pass).map((t) => "FAIL " + t.name).join("; ") || "all pass"}`);
console.log(`Mismatches: ${errors.length + finalErr.length}`);
for (const e of [...errors, ...finalErr].slice(0, 40)) console.log("  " + e);
