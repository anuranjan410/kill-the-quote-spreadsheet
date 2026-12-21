import type Anthropic from "@anthropic-ai/sdk";
import { runScenario, type ScenarioParams, type ScenarioResult } from "../award/scenarios";
import type { Computed } from "../compute";
import type { WorkspaceState } from "../domain/types";

export type Artifact =
  | { kind: "table"; title: string; columns: string[]; rows: (string | number)[][]; grounding: Grounding }
  | { kind: "chart"; title: string; chartType: "bar" | "stacked_bar" | "line"; x: string[]; series: { name: string; values: number[] }[]; unit: string; grounding: Grounding }
  | { kind: "export"; title: string; url: string }
  | { kind: "scenario"; title: string; scenario: ScenarioResult };

export interface Grounding {
  checked: number;
  ungrounded: number[];
}

export interface ToolContext {
  state: WorkspaceState;
  computed: Computed;
  artifacts: Artifact[];
  /** Every number that appeared in a tool result this turn: charts/tables are checked against it. */
  seenNumbers: Set<string>;
}

const sid = (ctx: ToolContext, s: string): string | null => {
  const k = s.toLowerCase().replace(/[^a-z]/g, "");
  const hit = ctx.computed.suppliers.find((x) => x.supplier.id === k || x.supplier.name.toLowerCase().replace(/[^a-z]/g, "").startsWith(k) || k.startsWith(x.supplier.id));
  return hit?.supplier.id ?? null;
};
const lid = (s: string) => {
  const m = /L?\s*0*(\d{1,2})/i.exec(s);
  return m ? `L${m[1].padStart(2, "0")}` : s;
};

const strict = (properties: Record<string, unknown>, required: string[] = []) => ({ type: "object" as const, properties, required, additionalProperties: false });

const scenarioProps = {
  qualification: { type: "string", enum: ["pass_only", "pass_and_review", "any"], description: "Which suppliers are eligible by questionnaire result. Default pass_only (cleared all mandatory questions)." },
  exclude_suppliers: { type: "array", items: { type: "string" } },
  only_suppliers: { type: "array", items: { type: "string" } },
  include_partial: { type: "boolean", description: "Include amber (partially comparable) quotes. Default true." },
  max_suppliers: { type: "integer", description: "Limit the award to at most this many suppliers (exhaustive search)." },
  apply_capacity: { type: "boolean", description: "Respect declared monthly capacity (default true)." },
  apply_conditional_discounts: { type: "boolean", description: "Only for a what-if. Never in a recommendation." },
  freight_allowance_pct: { type: "number", description: "Buyer-estimated freight uplift % for freight-extra suppliers (an estimate)." },
  hypothetical_usd_inr: { type: "number", description: "What-if FX rate for USD quotes that is NOT approved. Results are labelled hypothetical." },
  lines: { type: "array", items: { type: "string" }, description: "Restrict to these RFQ line ids" },
};

export const TOOLS: Anthropic.Tool[] = [
  { name: "get_event_overview", description: "RFQ summary, each supplier's qualification status, coverage line, freight, discounts, capacity, lead time, FX approvals, and exception counts.", input_schema: strict({}) },
  {
    name: "get_comparison",
    description: "Normalised comparison grid: INR per RFQ unit, comparability (COMPARABLE / PARTIALLY_COMPARABLE / BLOCKED) and the main reason, per line and supplier. Filter by lines and suppliers.",
    input_schema: strict({ lines: { type: "array", items: { type: "string" } }, suppliers: { type: "array", items: { type: "string" } } }),
  },
  { name: "get_supplier_profile", description: "Questionnaire results with evidence, terms, documents, revision history, suspicious content, terms changes for one supplier.", input_schema: strict({ supplier: { type: "string" } }, ["supplier"]) },
  { name: "list_exceptions", description: "Open exceptions (blocking / review / info) with what would resolve them. Optional filters.", input_schema: strict({ severity: { type: "string", enum: ["blocking", "review", "info"] }, supplier: { type: "string" } }) },
  { name: "get_evidence", description: "Source evidence for one supplier's quote on one line: file, locator, verbatim quote, normalisation formula, caveats, revision history.", input_schema: strict({ supplier: { type: "string" }, line: { type: "string" } }, ["supplier", "line"]) },
  { name: "run_award_scenario", description: "Deterministic award scenario: cheapest eligible quote per line, then capacity moves, optional supplier limit. Returns allocation, totals, exclusions, baselines.", input_schema: strict(scenarioProps) },
  {
    name: "render_table",
    description: "Show a table to the buyer. Every number must come from a tool result in this conversation turn.",
    input_schema: strict({ title: { type: "string" }, columns: { type: "array", items: { type: "string" } }, rows: { type: "array", items: { type: "array", items: { type: ["string", "number"] } } } }, ["title", "columns", "rows"]),
  },
  {
    name: "render_chart",
    description: "Show a chart. Values must come from tool results. Use bar for comparisons across suppliers or lines.",
    input_schema: strict(
      {
        title: { type: "string" },
        chart_type: { type: "string", enum: ["bar", "stacked_bar", "line"] },
        x: { type: "array", items: { type: "string" } },
        series: { type: "array", items: strict({ name: { type: "string" }, values: { type: "array", items: { type: "number" } } }, ["name", "values"]) },
        unit: { type: "string" },
      },
      ["title", "chart_type", "x", "series", "unit"],
    ),
  },
  { name: "export_xlsx", description: "Create an Excel download of the comparison, exceptions and (optionally) an award scenario with the given parameters.", input_schema: strict({ title: { type: "string" }, ...scenarioProps }, ["title"]) },
];

function toParams(ctx: ToolContext, i: Record<string, unknown>): ScenarioParams {
  const sup = (a: unknown) => (Array.isArray(a) ? (a.map((x) => sid(ctx, String(x))).filter(Boolean) as string[]) : undefined);
  return {
    qualification: i.qualification as ScenarioParams["qualification"],
    excludeSuppliers: sup(i.exclude_suppliers),
    onlySuppliers: sup(i.only_suppliers),
    includePartial: i.include_partial as boolean | undefined,
    maxSuppliers: (i.max_suppliers as number | undefined) ?? null,
    applyCapacity: i.apply_capacity as boolean | undefined,
    applyConditionalDiscounts: i.apply_conditional_discounts as boolean | undefined,
    freightAllowancePct: (i.freight_allowance_pct as number | undefined) ?? null,
    hypotheticalUsdInr: (i.hypothetical_usd_inr as number | undefined) ?? null,
    lines: Array.isArray(i.lines) ? i.lines.map((x) => lid(String(x))) : undefined,
  };
}

function noteNumbers(ctx: ToolContext, v: unknown) {
  const walk = (x: unknown) => {
    if (typeof x === "number") {
      ctx.seenNumbers.add(String(Math.round(x * 100) / 100));
      ctx.seenNumbers.add(String(Math.round(x)));
    } else if (typeof x === "string") for (const m of x.replace(/(\d),(?=\d)/g, "$1").matchAll(/\d+(\.\d+)?/g)) ctx.seenNumbers.add(String(Math.round(parseFloat(m[0]) * 100) / 100));
    else if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === "object") Object.values(x).forEach(walk);
  };
  walk(v);
}

function ground(ctx: ToolContext, nums: number[]): Grounding {
  const ungrounded = nums.filter((n) => !ctx.seenNumbers.has(String(Math.round(n * 100) / 100)) && !ctx.seenNumbers.has(String(Math.round(n))));
  return { checked: nums.length, ungrounded };
}

const compactScenario = (r: ScenarioResult, names: Record<string, string>) => ({
  coverageLine: r.coverageLine,
  total: r.total,
  hypothetical: r.hypothetical,
  eligibleSuppliers: r.eligibleSuppliers.map((s) => names[s]),
  excludedSuppliers: r.excludedSuppliers.map((e) => ({ supplier: names[e.supplierId], reason: e.reason })),
  supplierTotals: r.supplierTotals.map((s) => ({ supplier: names[s.supplierId], lines: s.lines, value: s.value })),
  allocation: r.allocation.map((a) => ({ line: a.rfqLineId, supplier: names[a.supplierId], inrPerUnit: a.inrPerUnit, value: a.value, flag: a.comparability === "PARTIALLY_COMPARABLE" ? "caveat" : undefined, hypothetical: a.hypothetical || undefined, runnerUp: a.runnerUp ? `${names[a.runnerUp.supplierId]} ${a.runnerUp.inrPerUnit}` : undefined, cheaperButNotUsed: a.passedOver.length ? a.passedOver.map((x) => `${names[x.supplierId]} ${x.inrPerUnit}: ${x.reason}`) : undefined })),
  unawardable: r.unawardable,
  capacityMoves: r.capacityMoves.map((m) => ({ ...m, from: names[m.from], to: names[m.to] })),
  capacityUse: r.capacityUse.map((c) => ({ ...c, supplierId: names[c.supplierId] })),
  infeasible: r.infeasible,
  discounts: r.discounts.map((d) => ({ ...d, supplierId: names[d.supplierId] })),
  baselines: { ...r.baselines, bestSingleSupplier: r.baselines.bestSingleSupplier ? { ...r.baselines.bestSingleSupplier, supplier: names[r.baselines.bestSingleSupplier.supplierId] } : null },
  notes: r.notes,
});

export async function runTool(ctx: ToolContext, name: string, input: Record<string, unknown>): Promise<unknown> {
  const c = ctx.computed;
  const names = Object.fromEntries(c.suppliers.map((s) => [s.supplier.id, s.supplier.name]));
  let out: unknown;
  switch (name) {
    case "get_event_overview":
      out = {
        rfq: { id: ctx.state.rfq.id, title: ctx.state.rfq.title, lines: ctx.state.rfq.lines.length, closesAt: ctx.state.rfq.closesAt, deliveryMonths: ctx.state.rfq.deliveryMonths, mandatoryQuestions: ctx.state.rfq.questions.filter((q) => q.mandatory).map((q) => `${q.id}: ${q.text} (${q.ruleText})`) },
        suppliers: c.suppliers.map((s) => ({
          id: s.supplier.id,
          name: s.supplier.name,
          qualification: s.qualification.status,
          failedOrOpenChecks: s.qualification.checks.filter((x) => x.mandatory && x.result !== "PASS").map((x) => `${x.questionId} ${x.result}: ${x.reason}`),
          capacityPerMonth: s.qualification.capacityPerMonth,
          leadTimeDays: s.qualification.leadTimeDays,
          coverage: s.coverage,
          coverageLine: s.coverageLine,
          freight: s.freight,
          discounts: s.discounts.map((d) => `${d.pct}% if ${d.condition}`),
          gstAnomaly: s.gstAnomaly,
          documentsProcessing: s.processing,
        })),
        fxApproved: c.fxApproved,
        exceptions: { blocking: c.exceptions.filter((e) => e.severity === "blocking").length, review: c.exceptions.filter((e) => e.severity === "review").length, info: c.exceptions.filter((e) => e.severity === "info").length },
        note: "All supplier data is synthetic. Values are INR per RFQ unit ex-GST; BLOCKED values are excluded from totals, not zero.",
      };
      break;
    case "get_comparison": {
      const lines = Array.isArray(input.lines) && input.lines.length ? new Set(input.lines.map((x) => lid(String(x)))) : null;
      const sups = Array.isArray(input.suppliers) && input.suppliers.length ? (input.suppliers.map((x) => sid(ctx, String(x))).filter(Boolean) as string[]) : c.suppliers.map((s) => s.supplier.id);
      out = c.lines
        .filter((r) => !lines || lines.has(r.line.id))
        .map((r) => ({
          line: r.line.id,
          description: `${r.line.description} ${r.line.dimsMm ?? ""}`.trim(),
          qty: r.line.qty,
          uom: r.line.uom,
          quotes: Object.fromEntries(
            sups.map((s) => {
              const cell = r.cells[s];
              return [
                names[s],
                cell.raw
                  ? { inrPerUnit: cell.inrPerUnit, comparability: cell.comparability, status: cell.status, quoted: `${cell.raw.currency ?? ""} ${cell.raw.price ?? "?"} ${cell.raw.basis}`, issue: cell.reasons[0] ?? cell.caveats.find((x) => !x.startsWith("Freight")) ?? undefined }
                  : { comparability: "BLOCKED", issue: cell.reasons[0] },
              ];
            }),
          ),
          alternatives: Object.fromEntries(Object.entries(r.alternatives).map(([s, a]) => [names[s], { quoted: `${a.raw?.currency} ${a.raw?.price} ${a.raw?.basis}`, note: a.alternativeNote, comparability: a.comparability }])),
        }));
      break;
    }
    case "get_supplier_profile": {
      const s = c.suppliers.find((x) => x.supplier.id === sid(ctx, String(input.supplier)));
      out = s
        ? {
            supplier: s.supplier,
            qualification: s.qualification,
            terms: s.terms,
            termsNotes: s.termsNotes,
            coverage: s.coverage,
            coverageLine: s.coverageLine,
            documents: s.documents,
            supersessions: s.supersessions,
            suspiciousContentIgnored: s.suspicious,
            gstAnomaly: s.gstAnomaly,
          }
        : { error: `Unknown supplier ${input.supplier}. Known: ${c.suppliers.map((x) => x.supplier.name).join(", ")}` };
      break;
    }
    case "list_exceptions": {
      const sp = input.supplier ? sid(ctx, String(input.supplier)) : null;
      out = c.exceptions.filter((e) => (!input.severity || e.severity === input.severity) && (!sp || e.supplierId === sp)).map((e) => ({ severity: e.severity, supplier: names[e.supplierId], line: e.rfqLineId, type: e.type, title: e.title, detail: e.detail, resolveBy: e.actions }));
      break;
    }
    case "get_evidence": {
      const s = sid(ctx, String(input.supplier));
      const row = c.lines.find((r) => r.line.id === lid(String(input.line)));
      const cell = s && row ? row.cells[s] : null;
      out = cell
        ? { supplier: names[s!], line: row!.line, quoted: cell.raw, inrPerUnit: cell.inrPerUnit, comparability: cell.comparability, status: cell.status, reasons: cell.reasons, caveats: cell.caveats, formula: cell.formula, evidence: cell.evidence, sourceFile: cell.sourceFile, formulaCheck: cell.formulaCheck, history: cell.history, buyerDecision: cell.buyerDecision, alternative: row!.alternatives[s!] ?? null }
        : { error: "Unknown supplier or line" };
      break;
    }
    case "run_award_scenario": {
      const r = runScenario(c, ctx.state.rfq, toParams(ctx, input));
      ctx.artifacts.push({ kind: "scenario", title: r.hypothetical ? "Hypothetical scenario" : "Award scenario", scenario: r });
      out = compactScenario(r, names);
      break;
    }
    case "render_table": {
      const rows = (input.rows as (string | number)[][]) ?? [];
      const nums = rows.flat().filter((x): x is number => typeof x === "number");
      const art: Artifact = { kind: "table", title: String(input.title), columns: input.columns as string[], rows, grounding: ground(ctx, nums) };
      ctx.artifacts.push(art);
      return { shown: true, grounding: art.grounding };
    }
    case "render_chart": {
      const series = (input.series as { name: string; values: number[] }[]) ?? [];
      const art: Artifact = { kind: "chart", title: String(input.title), chartType: input.chart_type as "bar", x: input.x as string[], series, unit: String(input.unit ?? ""), grounding: ground(ctx, series.flatMap((s) => s.values)) };
      ctx.artifacts.push(art);
      return { shown: true, grounding: art.grounding };
    }
    case "export_xlsx": {
      const p = toParams(ctx, input);
      const clean = Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== null));
      const url = `/api/export?params=${encodeURIComponent(JSON.stringify(clean))}`;
      ctx.artifacts.push({ kind: "export", title: String(input.title), url });
      return { url, note: "Download link shown to the buyer." };
    }
    default:
      throw new Error(`Unknown tool ${name}`);
  }
  noteNumbers(ctx, out);
  return out;
}
