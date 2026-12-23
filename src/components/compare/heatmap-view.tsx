"use client";

import type { Computed } from "@/lib/compute";
import { heatmapRows, heatmapTakeaway, type HeatCell } from "@/lib/compare/views";
import { cx } from "@/components/ui";
import { inr } from "@/components/workspace";

const HATCH = { backgroundImage: "repeating-linear-gradient(135deg, #f1f5f9 0 6px, #e2e8f0 6px 12px)" };

/** One hue only, so it never competes with the green / amber / red trust colours. Darker = further above the best. */
function shade(x: HeatCell) {
  if (x.pct === null) return "bg-white text-slate-900";
  if (x.pct < 0) return "bg-white text-slate-900 border border-dashed border-slate-400";
  if (x.pct === 0) return "bg-sky-50 text-sky-950 ring-2 ring-inset ring-sky-700";
  if (x.pct <= 5) return "bg-sky-100 text-sky-950";
  if (x.pct <= 15) return "bg-sky-200 text-sky-950";
  if (x.pct <= 30) return "bg-sky-300 text-sky-950";
  return "bg-sky-800 text-white";
}

function label(x: HeatCell, best: number | null) {
  if (x.state === "not_quoted") return "– not quoted";
  if (x.state === "excluded") return "✕ blocked";
  if (best === null || x.pct === null) return inr(x.price);
  if (x.pct === 0) return "best";
  return `${x.pct > 0 ? "+" : ""}${x.pct}%`;
}

export function HeatmapView({ c, rows, onOpen }: { c: Computed; rows: Computed["lines"]; onOpen: (supplierId: string, lineId: string) => void }) {
  const sups = c.suppliers;
  const heat = heatmapRows(rows, sups);
  const short = (n: string) => n.replace(/ (Pvt Ltd|LLP|Industries|Global|Solutions)$/g, "");
  return (
    <figure className="rounded-lg border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-3 py-2">
        <h2 className="text-sm font-semibold">How far each price is above the best eligible price</h2>
        <figcaption className="text-sm text-slate-800">{heatmapTakeaway(heat, sups)}</figcaption>
        <p className="mt-0.5 text-xs text-slate-600">
          Best eligible = cheapest usable price from a supplier that passed the questionnaire, with a minimum order that fits the quantity. A minus sign means cheaper than that, but not eligible. Excluded prices are hatched and not compared. Click a cell for its source.
        </p>
      </div>
      <div className="max-h-[calc(100vh-12rem)] overflow-auto" tabIndex={0} aria-label="Heatmap, scrollable">
        <table className="w-full min-w-[900px] table-fixed border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-slate-100">
            <tr>
              <th scope="col" className="w-[250px] px-3 py-2 text-left font-semibold">RFQ line</th>
              <th scope="col" className="w-[110px] px-2 py-2 text-right font-semibold">Best eligible</th>
              {sups.map((s) => (
                <th scope="col" key={s.supplier.id} className="px-2 py-2 text-left font-semibold">
                  {short(s.supplier.name)}
                  {s.qualification.status !== "PASS" && <span className="block text-xs font-normal text-slate-600">not eligible</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {heat.map((r) => (
              <tr key={r.lineId} className="border-t border-slate-100">
                <th scope="row" className="sticky left-0 bg-white px-3 py-1 text-left align-top font-normal">
                  <span className="font-medium">{r.lineId}</span> <span className="text-[13px]">{r.description}</span>
                </th>
                <td className="px-2 py-1 text-right align-top tabular">{r.best !== null ? inr(r.best) : <span className="text-xs text-slate-600">no eligible quote</span>}</td>
                {r.cells.map((x) => {
                  const name = sups.find((s) => s.supplier.id === x.supplierId)!.supplier.name;
                  const text = label(x, r.best);
                  return (
                    <td key={x.supplierId} className="p-0.5 align-top">
                      <button
                        type="button"
                        onClick={() => onOpen(x.supplierId, r.lineId)}
                        title={x.note ?? undefined}
                        style={x.state === "excluded" ? HATCH : undefined}
                        className={cx("w-full rounded px-2 py-1 text-left focus-visible:outline-2 focus-visible:outline-blue-600", x.state === "excluded" ? "text-slate-800" : x.state === "not_quoted" ? "bg-white text-slate-600" : shade(x))}
                      >
                        <span className="sr-only">{name} {r.lineId}: </span>
                        <span className="tabular font-medium">{text}</span>
                        {x.caveated && <span aria-hidden="true">*</span>}
                        {x.state === "usable" && r.best !== null && <span className="ml-1 text-xs tabular">{inr(x.price)}</span>}
                        {x.state === "usable" && !x.eligible && x.pct !== null && x.pct < 0 && <span className="block text-xs">not eligible</span>}
                        {x.caveated && <span className="sr-only">, with caveat: {x.note}</span>}
                        {x.state === "excluded" && x.note && <span className="block truncate text-xs">{x.note}</span>}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="px-3 py-2 text-xs text-slate-600">
        Key: <span className="rounded bg-sky-50 px-1 ring-1 ring-sky-700">best</span> · <span className="rounded bg-sky-100 px-1">up to 5%</span> · <span className="rounded bg-sky-200 px-1">6–15%</span> · <span className="rounded bg-sky-300 px-1">16–30%</span> · <span className="rounded bg-sky-800 px-1 text-white">over 30%</span> · * has a caveat · ✕ blocked, left out of totals · – not quoted (not the same as free).
      </p>
    </figure>
  );
}
