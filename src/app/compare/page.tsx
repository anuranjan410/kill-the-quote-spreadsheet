"use client";

import { useMemo, useState } from "react";
import type { Cell } from "@/lib/compute";
import { CellDrawer } from "@/components/cell-drawer";
import { Badge, Button, PageTitle, cx, qualTone, Ready } from "@/components/ui";
import { inr, inrBig, useWorkspace } from "@/components/workspace";

const CELL = {
  COMPARABLE: "bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
  PARTIALLY_COMPARABLE: "bg-amber-50 text-amber-900 hover:bg-amber-100",
  BLOCKED: "bg-rose-50 text-rose-900 hover:bg-rose-100",
} as const;

function Compare() {
  const { view } = useWorkspace();
  const c = view!.computed;
  const [open, setOpen] = useState<{ s: string; l: string } | null>(null);
  const [onlyIssues, setOnlyIssues] = useState(false);
  const sups = c.suppliers;

  const rows = useMemo(
    () => (onlyIssues ? c.lines.filter((r) => Object.values(r.cells).some((x) => x.comparability !== "COMPARABLE") || Object.keys(r.alternatives).length) : c.lines),
    [c.lines, onlyIssues],
  );
  const openCell: Cell | null = open ? (c.lines.find((r) => r.line.id === open.l)?.cells[open.s] ?? null) : null;

  return (
    <div>
      <PageTitle
        title="Comparison"
        sub="₹ per RFQ unit, ex-GST. Green = comparable · amber = comparable with a stated assumption · red = excluded from totals until resolved. Click any cell for its source."
        right={
          <>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={onlyIssues} onChange={(e) => setOnlyIssues(e.target.checked)} /> Only lines with issues
            </label>
            <a href={`/api/export`} className="rounded-md bg-white px-3 py-1.5 text-sm font-medium ring-1 ring-slate-300 hover:bg-slate-50">Download Excel</a>
          </>
        }
      />
      <div className="overflow-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full min-w-[1100px] table-fixed border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-slate-100">
            <tr>
              <th scope="col" className="w-[250px] px-3 py-2 text-left font-semibold">RFQ line</th>
              {sups.map((s) => (
                <th scope="col" key={s.supplier.id} className="px-2 py-2 text-left align-top font-semibold">
                  <div>{s.supplier.name.replace(/ (Pvt Ltd|LLP|Industries|Global|Solutions)$/g, "")}</div>
                  <Badge tone={qualTone(s.qualification.status)}>{s.qualification.status.replace("_", " ")}</Badge>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const vals = sups.map((s) => r.cells[s.supplier.id]).filter((x) => x.comparability !== "BLOCKED" && x.inrPerUnit !== null);
              const min = vals.length ? Math.min(...vals.map((x) => x.inrPerUnit!)) : null;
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
                    const best = min !== null && cell.inrPerUnit === min && cell.comparability !== "BLOCKED";
                    return (
                      <td key={s.supplier.id} className="p-0.5 align-top">
                        <button
                          onClick={() => setOpen({ s: s.supplier.id, l: r.line.id })}
                          className={cx("w-full rounded px-2 py-1 text-left focus-visible:outline-2 focus-visible:outline-blue-600", notQuoted ? "bg-slate-50 text-slate-700 hover:bg-slate-100" : CELL[cell.comparability])}
                        >
                          {/* Accessible name = supplier + line, then exactly the visible text (WCAG 2.5.3 label in name). */}
                          <span className="sr-only">{s.supplier.name} {r.line.id}: </span>
                          <span className={cx("tabular", best && "font-bold underline decoration-2 underline-offset-2")}>
                            {notQuoted ? "not quoted" : cell.inrPerUnit !== null ? inr(cell.inrPerUnit) : "blocked"}
                          </span>
                          {cell.comparability === "BLOCKED" && cell.inrPerUnit !== null && <span className="ml-1 text-xs">(excluded)</span>}
                          {alt && <span className="ml-1 rounded bg-violet-200 px-1 text-[10px] text-violet-900">alt</span>}
                          {cell.buyerDecision && <span className="ml-1 text-[10px] text-blue-700" title={cell.buyerDecision}>●</span>}
                          <div className="truncate text-[11px]">{cell.reasons[0] ?? cell.caveats.find((x) => !/^Freight/.test(x)) ?? (cell.raw ? `${cell.raw.currency ?? ""} ${cell.raw.price ?? "?"} ${cell.raw.basis}` : "")}</div>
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
              <th scope="row" className="px-3 py-2 text-left">Comparable total (only lines that are not blocked)</th>
              {sups.map((s) => (
                <td key={s.supplier.id} className="px-2 py-2 align-top">
                  <div className="font-semibold tabular">{s.linesIncluded ? inrBig(s.comparableValue) : "—"}</div>
                  <div className="text-[11px] text-slate-600">{s.coverageLine.replace(/^₹[\d,]+ /, "")}</div>
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-600">
        Bold underlined = lowest comparable price on the line. Totals are not comparable across suppliers when they cover different lines; use the <a className="text-blue-700 underline" href="/award">award scenarios</a> for a like-for-like total. {view!.computed.fxApproved.length ? `USD rate approved: ₹${view!.computed.fxApproved.at(-1)!.inrPerUnit}.` : "No USD rate approved yet, so USD quotes are excluded."}
      </p>
      {openCell && <CellDrawer key={openCell.supplierId + openCell.rfqLineId} cell={openCell} onClose={() => setOpen(null)} />}
      {rows.length === 0 && <Button onClick={() => setOnlyIssues(false)}>Show all lines</Button>}
    </div>
  );
}

export default function Page() {
  return (
    <Ready>
      <Compare />
    </Ready>
  );
}
