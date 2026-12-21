import type { Computed, Cell } from "../compute";
import type { Rfq } from "../domain/types";
import { HISTORICAL_CONTRACTS } from "../seed/suppliers";

export interface ScenarioParams {
  /** Which supplier qualification results are eligible. Default: PASS only. */
  qualification?: "pass_only" | "pass_and_review" | "any";
  excludeSuppliers?: string[];
  onlySuppliers?: string[];
  /** Include amber (partially comparable) quotes. Default true. */
  includePartial?: boolean;
  maxSuppliers?: number | null;
  applyCapacity?: boolean;
  applyConditionalDiscounts?: boolean;
  /** % uplift added to suppliers whose freight is extra (buyer estimate, labelled as such). */
  freightAllowancePct?: number | null;
  /** What-if only: an FX rate that is NOT approved, used to show what USD quotes would do. */
  hypotheticalUsdInr?: number | null;
  lines?: string[];
}

export interface AllocationRow {
  rfqLineId: string;
  description: string;
  qty: number;
  supplierId: string;
  inrPerUnit: number;
  value: number;
  comparability: string;
  caveats: string[];
  hypothetical: boolean;
  runnerUp: { supplierId: string; inrPerUnit: number } | null;
  passedOver: { supplierId: string; inrPerUnit: number; reason: string }[];
}

export interface ScenarioResult {
  params: Required<Omit<ScenarioParams, "lines" | "onlySuppliers">> & { lines: string[] | null; onlySuppliers: string[] | null };
  eligibleSuppliers: string[];
  excludedSuppliers: { supplierId: string; reason: string }[];
  allocation: AllocationRow[];
  unawardable: { rfqLineId: string; reason: string }[];
  total: number;
  totalBeforeDiscounts: number;
  capacityMoves: { rfqLineId: string; from: string; to: string; extraCost: number; reason: string }[];
  capacityUse: { supplierId: string; volumePerMonth: number; capacityPerMonth: number | null; over: boolean }[];
  infeasible: string[];
  discounts: { supplierId: string; pct: number; condition: string | null; applied: boolean; amount: number; note: string }[];
  baselines: {
    cheapestPerLineNoCapacity: number | null;
    bestSingleSupplier: { supplierId: string; total: number; linesCovered: number } | null;
    lastYearRatesOnAwardedLines: { total: number; lines: number; contractRef: string } | null;
  };
  supplierTotals: { supplierId: string; lines: number; value: number }[];
  coverageLine: string;
  inputHash: string;
  hypothetical: boolean;
  notes: string[];
}

const DEFAULTS = {
  qualification: "pass_only" as NonNullable<ScenarioParams["qualification"]>,
  excludeSuppliers: [] as string[],
  includePartial: true,
  maxSuppliers: null as number | null,
  applyCapacity: true,
  applyConditionalDiscounts: false,
  freightAllowancePct: null as number | null,
  hypotheticalUsdInr: null as number | null,
};

interface Option {
  supplierId: string;
  price: number;
  cell: Cell;
  hypothetical: boolean;
}

function optionsFor(c: Computed, rfq: Rfq, lineIdx: number, suppliers: string[], p: typeof DEFAULTS, freightBySupplier: Map<string, string>): Option[] {
  const row = c.lines[lineIdx];
  const out: Option[] = [];
  for (const sid of suppliers) {
    const cell = row.cells[sid];
    if (!cell) continue;
    if (cell.moqConflict) continue;
    let price: number | null = null;
    let hypothetical = false;
    if (cell.comparability === "COMPARABLE" || (cell.comparability === "PARTIALLY_COMPARABLE" && p.includePartial)) {
      price = cell.inrPerUnit;
      // A what-if rate also applies after finance approved a rate: re-convert from the approved rate.
      const approved = c.fxApproved.filter((f) => f.currency === "USD").at(-1)?.inrPerUnit;
      if (p.hypotheticalUsdInr && cell.raw?.currency === "USD" && approved && price !== null) {
        price = (price / approved) * p.hypotheticalUsdInr;
        hypothetical = true;
      }
    } else if (
      p.hypotheticalUsdInr &&
      cell.raw?.currency === "USD" &&
      cell.raw.price !== null &&
      cell.reasons.length === 1 &&
      /no buyer-approved FX/.test(cell.reasons[0]) &&
      p.includePartial
    ) {
      // Only the FX block stands between this quote and comparison: show it as a labelled what-if.
      const m = /USD ([\d.,]+)\/\w+$/.exec(cell.formula);
      const usd = m ? parseFloat(m[1].replace(/,/g, "")) : null;
      if (usd !== null) {
        price = usd * p.hypotheticalUsdInr;
        hypothetical = true;
      }
    }
    if (price === null) continue;
    const fr = freightBySupplier.get(sid);
    if (p.freightAllowancePct && (fr === "extra_actuals" || fr === "extra_fixed")) price = price * (1 + p.freightAllowancePct / 100);
    out.push({ supplierId: sid, price, cell, hypothetical });
  }
  void rfq;
  return out.sort((a, b) => a.price - b.price);
}

interface Solve {
  allocation: Map<number, Option>;
  options: Map<number, Option[]>;
  moves: ScenarioResult["capacityMoves"];
  infeasible: string[];
  unawardable: { rfqLineId: string; reason: string }[];
}

function solve(c: Computed, rfq: Rfq, lineIdxs: number[], suppliers: string[], p: typeof DEFAULTS, caps: Map<string, number | null>, freight: Map<string, string>): Solve {
  const allocation = new Map<number, Option>();
  const options = new Map<number, Option[]>();
  const unawardable: Solve["unawardable"] = [];
  for (const i of lineIdxs) {
    const opts = optionsFor(c, rfq, i, suppliers, p, freight);
    options.set(i, opts);
    if (opts.length) allocation.set(i, opts[0]);
    else unawardable.push({ rfqLineId: c.lines[i].line.id, reason: reasonUnawardable(c, i, suppliers) });
  }
  const moves: Solve["moves"] = [];
  const infeasible: string[] = [];
  if (p.applyCapacity) {
    const vol = (sid: string) => [...allocation.entries()].filter(([, o]) => o.supplierId === sid).reduce((a, [i]) => a + c.lines[i].line.qty / rfq.deliveryMonths, 0);
    for (let guard = 0; guard < 200; guard++) {
      const over = suppliers.find((s) => caps.get(s) != null && vol(s) > (caps.get(s) as number) + 1e-9);
      if (!over) break;
      // Move the line with the smallest extra cost per unit of monthly volume freed, to a supplier with room.
      let best: { i: number; to: Option; perVol: number; extra: number } | null = null;
      for (const [i, o] of allocation) {
        if (o.supplierId !== over) continue;
        const v = c.lines[i].line.qty / rfq.deliveryMonths;
        for (const alt of options.get(i)!) {
          if (alt.supplierId === over) continue;
          const cap = caps.get(alt.supplierId);
          if (cap != null && vol(alt.supplierId) + v > cap + 1e-9) continue;
          const extra = (alt.price - o.price) * c.lines[i].line.qty;
          const perVol = extra / v;
          if (!best || perVol < best.perVol) best = { i, to: alt, perVol, extra };
          break; // options are sorted; first feasible alternative is the cheapest
        }
      }
      if (!best) {
        infeasible.push(`${over} is over its stated capacity (${Math.round(vol(over)).toLocaleString("en-IN")} vs ${(caps.get(over) as number).toLocaleString("en-IN")} units/month) and no other eligible supplier can take its lines`);
        break;
      }
      moves.push({ rfqLineId: c.lines[best.i].line.id, from: over, to: best.to.supplierId, extraCost: Math.round(best.extra), reason: `${over} over capacity` });
      allocation.set(best.i, best.to);
    }
  }
  return { allocation, options, moves, infeasible, unawardable };
}

function reasonUnawardable(c: Computed, i: number, suppliers: string[]): string {
  const row = c.lines[i];
  const parts = suppliers.map((s) => {
    const cell = row.cells[s];
    if (!cell?.raw) return `${s}: not quoted`;
    if (cell.moqConflict) return `${s}: minimum order ${cell.moq!.toLocaleString("en-IN")} above qty ${row.line.qty.toLocaleString("en-IN")}`;
    return `${s}: ${cell.reasons[0] ?? cell.comparability}`;
  });
  return suppliers.length ? parts.join("; ") : "No eligible suppliers";
}

const sumAlloc = (c: Computed, a: Map<number, Option>) => [...a.entries()].reduce((t, [i, o]) => t + o.price * c.lines[i].line.qty, 0);

export function runScenario(c: Computed, rfq: Rfq, params: ScenarioParams = {}): ScenarioResult {
  const p = { ...DEFAULTS, ...Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined)) } as typeof DEFAULTS & ScenarioParams;
  const notes: string[] = [];
  const excludedSuppliers: ScenarioResult["excludedSuppliers"] = [];
  const eligible: string[] = [];
  for (const s of c.suppliers) {
    const sid = s.supplier.id;
    const q = s.qualification.status;
    if (p.excludeSuppliers.includes(sid)) excludedSuppliers.push({ supplierId: sid, reason: "Excluded by request" });
    else if (params.onlySuppliers && !params.onlySuppliers.includes(sid)) excludedSuppliers.push({ supplierId: sid, reason: "Not in the requested supplier set" });
    else if (p.qualification === "pass_only" && q !== "PASS") excludedSuppliers.push({ supplierId: sid, reason: `Qualification ${q}: ${s.qualification.checks.filter((x) => x.mandatory && x.result !== "PASS").map((x) => `${x.questionId} ${x.reason}`).join("; ")}` });
    else if (p.qualification === "pass_and_review" && q === "FAIL") excludedSuppliers.push({ supplierId: sid, reason: `Qualification FAIL: ${s.qualification.checks.filter((x) => x.mandatory && x.result === "FAIL").map((x) => `${x.questionId} ${x.reason}`).join("; ")}` });
    else eligible.push(sid);
  }
  const caps = new Map(c.suppliers.map((s) => [s.supplier.id, s.qualification.capacityPerMonth]));
  const freight = new Map(c.suppliers.map((s) => [s.supplier.id, s.freight]));
  for (const sid of eligible) if (p.applyCapacity && caps.get(sid) == null) notes.push(`${sid}: capacity not stated, so no capacity limit was applied`);
  const lineIdxs = c.lines.map((_, i) => i).filter((i) => !params.lines || params.lines.includes(c.lines[i].line.id));

  // Choose the supplier set: all eligible, or the best subset of size ≤ k (exhaustive; at most 31 subsets).
  let chosen = eligible;
  let sol = solve(c, rfq, lineIdxs, chosen, p, caps, freight);
  if (p.maxSuppliers && p.maxSuppliers < eligible.length) {
    let best: { set: string[]; sol: Solve; covered: number; cost: number } | null = null;
    const n = eligible.length;
    for (let mask = 1; mask < 1 << n; mask++) {
      const set = eligible.filter((_, b) => mask & (1 << b));
      if (set.length > p.maxSuppliers) continue;
      const s = solve(c, rfq, lineIdxs, set, p, caps, freight);
      const covered = s.allocation.size;
      const cost = sumAlloc(c, s.allocation) + (s.infeasible.length ? 1e15 : 0);
      if (!best || covered > best.covered || (covered === best.covered && cost < best.cost)) best = { set, sol: s, covered, cost };
    }
    if (best) {
      chosen = best.set;
      sol = best.sol;
      notes.push(`Best set of at most ${p.maxSuppliers} suppliers: ${chosen.join(", ")} (all ${(1 << n) - 1} combinations checked; most lines covered first, then lowest cost)`);
    }
  }

  const allocation: AllocationRow[] = [...sol.allocation.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([i, o]) => {
      const row = c.lines[i];
      const runner = sol.options.get(i)!.find((x) => x.supplierId !== o.supplierId) ?? null;
      return {
        rfqLineId: row.line.id,
        description: `${row.line.description}${row.line.dimsMm ? ` ${row.line.dimsMm}` : ""}`,
        qty: row.line.qty,
        supplierId: o.supplierId,
        inrPerUnit: Math.round(o.price * 100) / 100,
        value: Math.round(o.price * row.line.qty),
        comparability: o.cell.comparability,
        caveats: o.cell.caveats,
        hypothetical: o.hypothetical,
        runnerUp: runner ? { supplierId: runner.supplierId, inrPerUnit: Math.round(runner.price * 100) / 100 } : null,
        // Cheaper quotes from chosen suppliers that the award could not use, with the reason in words.
        passedOver: chosen
          .map((sid) => row.cells[sid])
          .filter((x) => x && x.moqConflict && x.inrPerUnit !== null && x.inrPerUnit < o.price)
          .map((x) => ({ supplierId: x.supplierId, inrPerUnit: x.inrPerUnit!, reason: `Minimum order ${x.moq!.toLocaleString("en-IN")} is above the RFQ quantity ${row.line.qty.toLocaleString("en-IN")}` })),
      };
    });
  const totalBeforeDiscounts = allocation.reduce((a, r) => a + r.value, 0);

  // Conditional discounts: only when asked, and only if the condition can be checked and is met.
  const discounts: ScenarioResult["discounts"] = [];
  let discountTotal = 0;
  for (const s of c.suppliers) {
    for (const d of s.discounts) {
      const value = allocation.filter((r) => r.supplierId === s.supplier.id).reduce((a, r) => a + r.value, 0);
      const thr = d.condition ? /₹\s*([\d,]+)/.exec(d.condition) : null;
      const threshold = thr ? parseFloat(thr[1].replace(/,/g, "")) : null;
      const fullQty = d.condition ? /full (quoted )?quantit/i.test(d.condition) : false;
      let applied = false;
      let note = "";
      if (!p.applyConditionalDiscounts) note = "Not applied: base case never books conditional discounts";
      else if (threshold === null) note = "Not applied: condition cannot be checked automatically";
      else if (value <= threshold) note = `Not applied: awarded value ₹${value.toLocaleString("en-IN")} does not exceed ₹${threshold.toLocaleString("en-IN")}`;
      else if (fullQty && allocation.filter((r) => r.supplierId === s.supplier.id).length < s.coverage.quoted) note = "Not applied: condition requires the full quoted quantity, but this scenario awards only part of it";
      else {
        applied = true;
        note = `Applied: awarded value ₹${value.toLocaleString("en-IN")} exceeds ₹${threshold.toLocaleString("en-IN")}`;
      }
      const amount = applied ? Math.round((value * d.pct) / 100) : 0;
      discountTotal += amount;
      if (value > 0 || !p.applyConditionalDiscounts) discounts.push({ supplierId: s.supplier.id, pct: d.pct, condition: d.condition, applied, amount, note });
    }
  }

  // Baselines
  const noCap = solve(c, rfq, lineIdxs, chosen, { ...p, applyCapacity: false }, caps, freight);
  let bestSingle: ScenarioResult["baselines"]["bestSingleSupplier"] = null;
  for (const sid of eligible) {
    const s = solve(c, rfq, lineIdxs, [sid], { ...p, applyCapacity: false }, caps, freight);
    const t = { supplierId: sid, total: Math.round(sumAlloc(c, s.allocation)), linesCovered: s.allocation.size };
    if (!bestSingle || t.linesCovered > bestSingle.linesCovered || (t.linesCovered === bestSingle.linesCovered && t.total < bestSingle.total)) bestSingle = t;
  }
  // Last year's contract (the buyer's own record) as a reference price on the awarded lines.
  const lastYear = (() => {
    const contract = Object.values(HISTORICAL_CONTRACTS)[0];
    if (!contract) return null;
    const rows = allocation.filter((r) => contract.rates[r.rfqLineId] !== undefined);
    if (!rows.length) return null;
    return { total: Math.round(rows.reduce((a, r) => a + contract.rates[r.rfqLineId] * r.qty, 0)), lines: rows.length, contractRef: contract.contractRef };
  })();

  const capacityUse = chosen.map((sid) => {
    const v = allocation.filter((r) => r.supplierId === sid).reduce((a, r) => a + r.qty / rfq.deliveryMonths, 0);
    const cap = caps.get(sid) ?? null;
    return { supplierId: sid, volumePerMonth: Math.round(v), capacityPerMonth: cap, over: cap != null && v > cap };
  });
  const supplierTotals = chosen
    .map((sid) => ({ supplierId: sid, lines: allocation.filter((r) => r.supplierId === sid).length, value: allocation.filter((r) => r.supplierId === sid).reduce((a, r) => a + r.value, 0) }))
    .filter((x) => x.lines > 0);
  const total = totalBeforeDiscounts - discountTotal;
  const hypothetical = allocation.some((r) => r.hypothetical);
  if (hypothetical)
    notes.push(
      c.fxApproved.length
        ? `HYPOTHETICAL: USD quotes converted at a what-if rate of ₹${p.hypotheticalUsdInr}/USD instead of the approved ₹${c.fxApproved.at(-1)!.inrPerUnit}. A what-if total cannot be submitted.`
        : `HYPOTHETICAL: USD quotes converted at an unapproved what-if rate ₹${p.hypotheticalUsdInr}/USD. Not usable for award until a rate is approved.`,
    );
  if (p.freightAllowancePct) notes.push(`Freight-extra suppliers carry a buyer-estimated ${p.freightAllowancePct}% freight allowance (an estimate, not a quote).`);
  const partialLines = allocation.filter((r) => r.comparability === "PARTIALLY_COMPARABLE").length;
  const coverageLine = `₹${Math.round(total).toLocaleString("en-IN")} across ${allocation.length}/${lineIdxs.length} lines · ${sol.unawardable.length} unawardable${partialLines ? ` · ${partialLines} with caveats` : ""}${discountTotal ? ` · includes ₹${discountTotal.toLocaleString("en-IN")} conditional discount` : ""}`;

  return {
    params: {
      qualification: p.qualification,
      excludeSuppliers: p.excludeSuppliers,
      includePartial: p.includePartial,
      maxSuppliers: p.maxSuppliers,
      applyCapacity: p.applyCapacity,
      applyConditionalDiscounts: p.applyConditionalDiscounts,
      freightAllowancePct: p.freightAllowancePct,
      hypotheticalUsdInr: p.hypotheticalUsdInr,
      lines: params.lines ?? null,
      onlySuppliers: params.onlySuppliers ?? null,
    },
    eligibleSuppliers: eligible,
    excludedSuppliers,
    allocation,
    unawardable: sol.unawardable,
    total: Math.round(total),
    totalBeforeDiscounts: Math.round(totalBeforeDiscounts),
    capacityMoves: sol.moves,
    capacityUse,
    infeasible: sol.infeasible,
    discounts,
    baselines: { cheapestPerLineNoCapacity: Math.round(sumAlloc(c, noCap.allocation)), bestSingleSupplier: bestSingle, lastYearRatesOnAwardedLines: lastYear },
    supplierTotals,
    coverageLine,
    inputHash: c.inputHash,
    hypothetical,
    notes,
  };
}
