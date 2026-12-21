"use client";

import type { Computed } from "@/lib/compute";
import { coverage, coverageTakeaway } from "@/lib/compare/views";

const HATCH = { backgroundImage: "repeating-linear-gradient(135deg, #fecdd3 0 6px, #ffe4e6 6px 12px)" };
const PARTS = [
  { key: "comparable", label: "Comparable", cls: "bg-emerald-700", text: "text-white" },
  { key: "caveat", label: "With caveat", cls: "bg-amber-300", text: "text-amber-950" },
  { key: "excluded", label: "Excluded", cls: "", text: "text-rose-950", style: HATCH },
  { key: "notQuoted", label: "Not quoted", cls: "bg-slate-200", text: "text-slate-800" },
] as const;

/** 100% stacked bar per supplier, one scale for everyone, counts printed on and below the bars. Always all lines. */
export function CoverageView({ c }: { c: Computed }) {
  const sups = c.suppliers;
  const total = c.lines.length;
  const cov = coverage(c.lines, sups);
  return (
    <figure className="rounded-lg border border-slate-200 bg-white p-3">
      <h2 className="text-sm font-semibold">How much of the RFQ each supplier&apos;s prices cover</h2>
      <figcaption className="text-sm text-slate-800">{coverageTakeaway(cov, sups, total)}</figcaption>
      <p className="mt-0.5 text-xs text-slate-600">
        Always all {total} lines (the &ldquo;only lines with issues&rdquo; filter does not apply). Excluded prices are left out of totals until someone resolves them, for example a USD quote before finance approves a rate.
      </p>
      <ul className="mt-3 space-y-2.5" aria-hidden="true">
        {cov.map((x) => {
          const s = sups.find((y) => y.supplier.id === x.supplierId)!;
          return (
            <li key={x.supplierId} className="grid grid-cols-[220px_1fr] items-center gap-3">
              <span className="text-sm">
                {s.supplier.name}
                {s.qualification.status !== "PASS" && <span className="block text-xs text-slate-600">not eligible</span>}
              </span>
              <div className="flex h-7 overflow-hidden rounded border border-slate-300">
                {PARTS.map((p) =>
                  x[p.key] ? (
                    <div key={p.key} className={`flex items-center justify-center text-xs font-semibold ${p.cls} ${p.text}`} style={{ width: `${(x[p.key] / total) * 100}%`, ...("style" in p ? p.style : {}) }} title={`${p.label}: ${x[p.key]}`}>
                      {x[p.key]}
                    </div>
                  ) : null,
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 flex flex-wrap gap-3 text-xs text-slate-700" aria-hidden="true">
        {PARTS.map((p) => (
          <span key={p.key} className="inline-flex items-center gap-1">
            <span className={`inline-block h-3 w-3 rounded-sm border border-slate-300 ${p.cls}`} style={"style" in p ? p.style : undefined} />
            {p.label}
          </span>
        ))}
      </p>
      <table className="mt-3 w-full text-sm">
        <caption className="sr-only">Coverage by supplier, out of {total} lines</caption>
        <thead className="bg-slate-50 text-left">
          <tr>
            <th scope="col" className="px-2 py-1 font-semibold">Supplier</th>
            {PARTS.map((p) => <th scope="col" key={p.key} className="px-2 py-1 text-right font-semibold">{p.label}</th>)}
            <th scope="col" className="px-2 py-1 text-right font-semibold">Usable</th>
          </tr>
        </thead>
        <tbody>
          {cov.map((x) => (
            <tr key={x.supplierId} className="border-t border-slate-100">
              <th scope="row" className="px-2 py-1 text-left font-normal">{sups.find((y) => y.supplier.id === x.supplierId)!.supplier.name}</th>
              {PARTS.map((p) => <td key={p.key} className="px-2 py-1 text-right tabular">{x[p.key]}</td>)}
              <td className="px-2 py-1 text-right font-semibold tabular">{x.comparable + x.caveat} of {total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
