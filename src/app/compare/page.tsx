"use client";

import { useEffect, useMemo, useState } from "react";
import type { Cell } from "@/lib/compute";
import { CellDrawer } from "@/components/cell-drawer";
import { CoverageView } from "@/components/compare/coverage-view";
import { HeatmapView } from "@/components/compare/heatmap-view";
import { ViewTabs, isViewId, panelId, tabId, type ViewId } from "@/components/compare/view-tabs";
import { Button, PageIntro, PageTitle, StatusBadge, cx, qualTone, Ready } from "@/components/ui";
import { COMPARABILITY, MISSING, QUALIFICATION } from "@/lib/copy/labels";
import { inr, inrBig, useWorkspace } from "@/components/workspace";

const CELL = {
  COMPARABLE: "bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
  PARTIALLY_COMPARABLE: "bg-amber-50 text-amber-900 hover:bg-amber-100",
  BLOCKED: "bg-rose-50 text-rose-900 hover:bg-rose-100",
} as const;

function Compare() {
  const { view, role } = useWorkspace();
  const c = view!.computed;
  const [open, setOpen] = useState<{ s: string; l: string } | null>(null);
  const [onlyIssues, setOnlyIssues] = useState(false);
  const [tab, setTab] = useState<ViewId>("table");
  const sups = c.suppliers;

  // ?view= is read once after mount (not during render, so server and client HTML match). Unknown values fall back to the table.
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("view");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isViewId(v)) setTab(v);
  }, []);
  const pickTab = (v: ViewId) => {
    setTab(v);
    const u = new URL(window.location.href);
    if (v === "table") u.searchParams.delete("view");
    else u.searchParams.set("view", v);
    window.history.replaceState(null, "", u);
  };

  const rows = useMemo(
    () => (onlyIssues ? c.lines.filter((r) => Object.values(r.cells).some((x) => x.comparability !== "COMPARABLE") || Object.keys(r.alternatives).length) : c.lines),
    [c.lines, onlyIssues],
  );
  const openCell: Cell | null = open ? (c.lines.find((r) => r.line.id === open.l)?.cells[open.s] ?? null) : null;

  return (
    <div>
      <PageTitle
        title="Comparison"
        sub="Each cell is one supplier's price for one RFQ line. Click a cell to see where the number came from."
        right={
          <>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={onlyIssues} onChange={(e) => setOnlyIssues(e.target.checked)} /> Only lines with issues
            </label>
            <a href={`/api/export`} className="rounded-md bg-white px-3 py-1.5 text-sm font-medium ring-1 ring-slate-300 hover:bg-slate-50">Download Excel</a>
          </>
        }
      />
      <PageIntro purpose="Compare every supplier's price, line by line, on the same unit and currency." next="Open any cell marked caveat or blocked, then go to Exceptions to resolve what blocks the totals." nextHref="/exceptions" nextLabel="Go to Exceptions" />
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <ViewTabs value={tab} onChange={pickTab} />
        <details className="text-xs text-slate-700">
          <summary className="cursor-pointer">Why no pie or line chart?</summary>
          <p className="mt-1 max-w-md">Supplier totals are not parts of one whole, and five pies can&apos;t be compared accurately: the coverage bars show the same counts on one scale. Lines and suppliers are categories, not a time series, so a line chart would suggest a trend that isn&apos;t there. Award share is on the Award page.</p>
        </details>
      </div>
      <p className="mb-2 text-xs text-slate-700">How to read this: values are rupees per RFQ unit, ex-GST. The lowest eligible price on each line is tagged. Blocked and not-quoted cells are left out of totals, not counted as zero.</p>
      <div id={panelId} role="tabpanel" aria-labelledby={tabId(tab)}>
      {tab === "heatmap" && <HeatmapView c={c} rows={rows} onOpen={(s, l) => setOpen({ s, l })} />}
      {tab === "coverage" && <CoverageView c={c} />}
      {tab === "table" && (
      <>
      {/* Bounded height so the supplier header stays in view while scrolling 30 lines. */}
      <div className="max-h-[calc(100vh-9rem)] overflow-auto rounded-lg border border-slate-200 bg-white" tabIndex={0} aria-label="Comparison grid, scrollable">
        <table className="w-full min-w-[1100px] table-fixed border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-slate-100">
            <tr>
              <th scope="col" className="w-[250px] px-3 py-2 text-left font-semibold">RFQ line</th>
              {sups.map((s) => (
                <th scope="col" key={s.supplier.id} className="px-2 py-2 text-left align-top font-semibold">
                  <div>{s.supplier.name.replace(/ (Pvt Ltd|LLP|Industries|Global|Solutions)$/g, "")}</div>
                  <StatusBadge map={QUALIFICATION} code={s.qualification.status} tone={qualTone(s.qualification.status)} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              // "Lowest" only counts suppliers that passed qualification; a cheaper ineligible quote gets a separate tag.
              const usable = sups.map((s) => ({ s, x: r.cells[s.supplier.id] })).filter(({ x }) => x.comparability !== "BLOCKED" && x.inrPerUnit !== null);
              // A quote whose minimum order exceeds the RFQ quantity can't be awarded, so it can't be "lowest" either.
              const eligible = usable.filter(({ s, x }) => s.qualification.status === "PASS" && !x.moqConflict);
              const min = eligible.length ? Math.min(...eligible.map(({ x }) => x.inrPerUnit!)) : null;
              const minAll = usable.length ? Math.min(...usable.map(({ x }) => x.inrPerUnit!)) : null;
              return (
                <tr key={r.line.id} className="border-t border-slate-100">
                  <th scope="row" className="px-3 py-1.5 text-left align-top font-normal">
                    <span className="font-medium">{r.line.id}</span> <span className="text-[13px]">{r.line.description}</span>
                    <div className="text-xs text-slate-600">
                      {r.line.dimsMm} · {r.line.ply}-ply · {r.line.qty.toLocaleString("en-IN")} {r.line.uom}
                    </div>
                  </th>
                  {sups.map((s) => {
                    const cell = r.cells[s.supplier.id];
                    const alt = r.alternatives[s.supplier.id];
                    const notQuoted = !cell.raw;
                    const eligibleSup = s.qualification.status === "PASS" && !cell.moqConflict;
                    const best = eligibleSup && min !== null && cell.inrPerUnit === min && cell.comparability !== "BLOCKED";
                    const cheapestIneligible = !eligibleSup && minAll !== null && cell.inrPerUnit === minAll && cell.comparability !== "BLOCKED" && (min === null || minAll < min);
                    return (
                      <td key={s.supplier.id} className="p-0.5 align-top">
                        <button
                          onClick={() => setOpen({ s: s.supplier.id, l: r.line.id })}
                          className={cx("w-full rounded px-2 py-1 text-left focus-visible:outline-2 focus-visible:outline-blue-600", notQuoted ? "bg-slate-50 text-slate-700 hover:bg-slate-100" : CELL[cell.comparability])}
                        >
                          {/* Accessible name = supplier + line, then exactly the visible text (WCAG 2.5.3 label in name). */}
                          <span className="sr-only">{s.supplier.name} {r.line.id}: </span>
                          <span className={cx("tabular", best && "font-bold underline decoration-2 underline-offset-2")}>
                            <span aria-hidden="true" className="mr-1 font-semibold">{notQuoted ? "–" : COMPARABILITY[cell.comparability].icon}</span>
                            {notQuoted ? "not quoted" : cell.comparability === "BLOCKED" || cell.inrPerUnit === null ? "blocked" : inr(cell.inrPerUnit)}
                          </span>
                          {best && <span className="ml-1 rounded bg-emerald-700 px-1 text-xs font-medium text-white">lowest</span>}
                          {!notQuoted && cell.comparability === "PARTIALLY_COMPARABLE" && cell.inrPerUnit !== null && <span className="ml-1 text-xs" title={COMPARABILITY.PARTIALLY_COMPARABLE.help}>caveat</span>}
                          {cell.comparability === "BLOCKED" && !notQuoted && <span className="ml-1 text-xs" title={COMPARABILITY.BLOCKED.help}>(excluded from totals)</span>}
                          {cheapestIneligible && <span className="ml-1 text-xs" title="Cheapest quote on this line, but it cannot be awarded">{cell.moqConflict ? "(MOQ > qty)" : "(ineligible)"}</span>}
                          {alt && <span className="ml-1 rounded bg-teal-200 px-1 text-xs text-teal-900">alt</span>}
                          {cell.buyerDecision && <span className="ml-1 text-xs text-blue-700" title={cell.buyerDecision}>●</span>}
                          <div className="line-clamp-2 text-xs" title={cell.reasons[0] ?? undefined}>{cell.reasons[0] ?? cell.caveats.find((x) => !/^Freight/.test(x)) ?? (notQuoted ? MISSING.NOT_QUOTED : cell.raw ? `${cell.raw.currency ?? ""} ${cell.raw.price ?? "?"} ${cell.raw.basis}` : "")}</div>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
          <tfoot className="border-t-2 border-slate-300 bg-slate-50">
            <tr>
              <th scope="row" className="px-3 py-2 text-left">Comparable total (only lines that are not blocked; blocked lines are not counted as zero)</th>
              {sups.map((s) => (
                <td key={s.supplier.id} className="px-2 py-2 align-top">
                  <div className="font-semibold tabular">{s.linesIncluded ? inrBig(s.comparableValue) : "—"}</div>
                  <div className="text-xs text-slate-600">{s.coverageLine.replace(/^₹[\d,]+ /, "")}</div>
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-600">
        Legend: ✓ comparable, ! comparable with a caveat, ✕ cannot compare yet (blocked), – not quoted (not the same as free). Lowest = cheapest comparable price from a supplier that passed qualification. The green &ldquo;lowest&rdquo; tag marks it. A cheaper quote that cannot be awarded (supplier did not pass, or minimum order above the quantity) is tagged &ldquo;ineligible&rdquo;. Totals are not comparable across suppliers when they cover different lines; use the <a className="text-blue-700 underline" href="/award">award scenarios</a> for a like-for-like total. {view!.computed.fxApproved.length ? `USD rate approved: ₹${view!.computed.fxApproved.at(-1)!.inrPerUnit}.` : "No USD rate approved yet, so USD quotes are excluded."}
      </p>
      </>
      )}
      </div>
      {/* Below the grid so the prices are the first thing on screen; analyst links to #q-Qn still open it. */}
      <Questionnaire />
      {/* Keyed by role too: a half-filled buyer form must not carry over into the finance view. */}
      {openCell && <CellDrawer key={openCell.supplierId + openCell.rfqLineId + role} cell={openCell} onClose={() => setOpen(null)} />}
      {rows.length === 0 && tab !== "coverage" && <Button onClick={() => setOnlyIssues(false)}>Show all lines</Button>}
    </div>
  );
}

const RESULT_TONE: Record<string, string> = { PASS: "text-emerald-800", FAIL: "text-rose-800", NEEDS_REVIEW: "text-amber-800", NOT_STATED: "text-amber-800", INFO: "text-slate-700" };

/** Questionnaire answers next to the prices: one row per question, one column per supplier, with the source. */
function Questionnaire() {
  const { view } = useWorkspace();
  const sups = view!.computed.suppliers;
  const questions = view!.rfq.questions;
  const failing = sups.filter((s) => s.qualification.status !== "PASS").length;
  // Analyst source links arrive as /compare#q-Q3: open the questionnaire and bring that question into view.
  const [linked, setLinked] = useState<string | null>(null);
  useEffect(() => {
    const id = /^#q-(Q\d+)$/.exec(window.location.hash)?.[1] ?? null;
    if (!id) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLinked(id);
    requestAnimationFrame(() => document.getElementById(`q-${id}`)?.scrollIntoView({ block: "center" }));
  }, []);
  return (
    <details className="mb-3 rounded-lg border border-slate-200 bg-white" open={failing > 0 || !!linked}>
      <summary className="cursor-pointer px-3 py-2 text-sm font-semibold">
        Questionnaire and eligibility ({sups.filter((s) => s.qualification.status === "PASS").length} of {sups.length} suppliers passed every mandatory question)
      </summary>
      <div className="overflow-auto">
        <table className="w-full min-w-[1100px] table-fixed border-collapse text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th scope="col" className="w-[250px] px-3 py-1.5 text-left font-semibold">Question</th>
              {sups.map((s) => (
                <th scope="col" key={s.supplier.id} className="px-2 py-1.5 text-left font-semibold">{s.supplier.name.replace(/ (Pvt Ltd|LLP|Industries|Global|Solutions)$/g, "")}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {questions.map((q) => (
              <tr key={q.id} id={`q-${q.id}`} className={cx("border-t border-slate-100", linked === q.id && "bg-yellow-50")}>
                <th scope="row" className="px-3 py-1.5 text-left align-top font-normal">
                  <span className="font-medium">{q.id}</span> {q.text}
                  {q.mandatory && <div className="text-xs text-slate-600">Mandatory{q.ruleText ? `: ${q.ruleText}` : ""}</div>}
                </th>
                {sups.map((s) => {
                  const ch = s.qualification.checks.find((x) => x.questionId === q.id);
                  return (
                    <td key={s.supplier.id} className="px-2 py-1.5 align-top">
                      {ch ? (
                        <>
                          <div className={cx("text-xs font-semibold", RESULT_TONE[ch.result])}>{ch.result === "INFO" ? "Answer" : ch.result.replace("_", " ")}</div>
                          <div className="text-xs">{ch.answer ?? "No answer"}</div>
                          {ch.result !== "PASS" && ch.result !== "INFO" && <div className="text-xs text-slate-600">{ch.reason}</div>}
                          {ch.source && <div className="truncate text-xs text-slate-600" title={ch.evidence?.quote ?? ""}>Source: {ch.source}</div>}
                        </>
                      ) : (
                        <span className="text-xs text-slate-600">No answer</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export default function Page() {
  return (
    <Ready>
      <Compare />
    </Ready>
  );
}
