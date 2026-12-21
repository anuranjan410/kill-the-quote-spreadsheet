// View models for the Comparison page's chart views. Pure projections of the computed comparison:
// the views never work out their own numbers, so every view agrees with the table.
import type { Cell, Computed } from "../compute";

type Row = Computed["lines"][number];
type Sup = Computed["suppliers"][number];

/** Has a supplier price that is not excluded and converts to rupees. Amber cells count, as in the table. */
export const usable = (x: Cell | undefined) => !!x?.raw && x.comparability !== "BLOCKED" && x.inrPerUnit !== null;
/** Could be awarded: supplier passed the questionnaire and the minimum order fits the RFQ quantity. */
const eligible = (s: Sup, x: Cell) => s.qualification.status === "PASS" && !x.moqConflict;

/** Cheapest usable, awardable price on the line, or null when there is none. Same rule as the table's bold marker. */
export function bestEligible(row: Row, sups: Sup[]): number | null {
  const ps = sups.map((s) => ({ s, x: row.cells[s.supplier.id] })).filter(({ s, x }) => usable(x) && eligible(s, x)).map(({ x }) => x.inrPerUnit!);
  return ps.length ? Math.min(...ps) : null;
}

export interface HeatCell {
  supplierId: string;
  state: "not_quoted" | "excluded" | "usable";
  price: number | null;
  /** Whole % above the best eligible price; negative = cheaper than it (only possible when not eligible). Null when there is no baseline or no usable price. */
  pct: number | null;
  eligible: boolean;
  caveated: boolean;
  /** First reason (excluded) or caveat (amber), for the accessible name and tooltip. */
  note: string | null;
}
export interface HeatRow {
  lineId: string;
  description: string;
  best: number | null;
  cells: HeatCell[];
}

export function heatmapRows(rows: Row[], sups: Sup[]): HeatRow[] {
  return rows.map((row) => {
    const best = bestEligible(row, sups);
    return {
      lineId: row.line.id,
      description: row.line.description,
      best,
      cells: sups.map((s) => {
        const x = row.cells[s.supplier.id];
        const state: HeatCell["state"] = !x?.raw ? "not_quoted" : usable(x) ? "usable" : "excluded";
        const price = state === "usable" ? x.inrPerUnit : null;
        return {
          supplierId: s.supplier.id,
          state,
          price,
          pct: price !== null && best !== null ? Math.round((price / best - 1) * 100) : null,
          eligible: !!x && eligible(s, x),
          caveated: state === "usable" && x.comparability === "PARTIALLY_COMPARABLE",
          note: state === "excluded" ? (x.reasons[0] ?? null) : state === "usable" ? (x.caveats[0] ?? null) : null,
        };
      }),
    };
  });
}

export interface SupplierCoverage {
  supplierId: string;
  comparable: number;
  caveat: number;
  excluded: number;
  notQuoted: number;
}

/** Counted from the cells (not summary fields), so the four parts always add up to the number of lines. */
export function coverage(rows: Row[], sups: Sup[]): SupplierCoverage[] {
  return sups.map((s) => {
    const out = { supplierId: s.supplier.id, comparable: 0, caveat: 0, excluded: 0, notQuoted: 0 };
    for (const r of rows) {
      const x = r.cells[s.supplier.id];
      if (!x?.raw) out.notQuoted++;
      else if (!usable(x)) out.excluded++;
      else if (x.comparability === "PARTIALLY_COMPARABLE") out.caveat++;
      else out.comparable++;
    }
    return out;
  });
}

const nameOf = (sups: Sup[], id: string) => sups.find((s) => s.supplier.id === id)?.supplier.name ?? id;
const and = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const lines = (n: number) => `${n} line${n === 1 ? "" : "s"}`;

export function heatmapTakeaway(rows: HeatRow[], sups: Sup[]): string {
  const noBase = rows.filter((r) => r.best === null).length;
  const tail = noBase ? ` ${lines(noBase)} ${noBase === 1 ? "has" : "have"} no eligible quote.` : "";
  const passed = sups.filter((s) => s.qualification.status === "PASS");
  if (!passed.length) return "No supplier passed the questionnaire, so there is no eligible best price to compare against.";
  const near = passed.map((s, i) => ({ id: s.supplier.id, n: rows.filter((r) => { const x = r.cells[sups.indexOf(s)]; return x.eligible && x.pct !== null && x.pct <= 5; }).length, i }));
  const top = near.reduce((a, b) => (b.n > a.n ? b : a));
  return `${nameOf(sups, top.id)} is within 5% of the best eligible price on ${top.n} of ${lines(rows.length)}.${tail}`;
}

export function coverageTakeaway(cov: SupplierCoverage[], sups: Sup[], total: number): string {
  const u = cov.map((x) => ({ id: x.supplierId, n: x.comparable + x.caveat }));
  const max = Math.max(...u.map((x) => x.n));
  const min = Math.min(...u.map((x) => x.n));
  if (max === min) return `Every supplier has usable prices on ${max} of ${lines(total)}.`;
  const tag = (id: string) => `${nameOf(sups, id)}${sups.find((s) => s.supplier.id === id)?.qualification.status === "PASS" ? "" : " (not eligible)"}`;
  const who = (n: number) => and(u.filter((x) => x.n === n).map((x) => tag(x.id)));
  return `Most usable lines: ${who(max)} (${max} of ${total}). Fewest: ${who(min)} (${min} of ${total}).`;
}
