"use client";

import { useEffect, useState } from "react";
import type { Evidence } from "@/lib/domain/types";
import { EVIDENCE } from "@/lib/copy/labels";
import { StatusBadge } from "./ui";

interface Unit {
  locator: string;
  text: string;
  formula?: string;
  cached?: number;
  computed?: number | null;
}
interface Preview {
  document: { id: string; filename: string; mime: string };
  format: string;
  units: Unit[];
  formulaMismatches: { locator: string; formula: string; cached: number; computed: number }[];
}

const cache = new Map<string, Promise<Preview>>();
function loadPreview(id: string) {
  if (!cache.has(id)) cache.set(id, fetch(`/api/documents/${encodeURIComponent(id)}/preview`).then((r) => (r.ok ? r.json() : Promise.reject(new Error("Preview failed")))));
  return cache.get(id)!;
}

const EV_TONE: Record<string, "green" | "amber" | "red" | "teal" | "grey"> = {
  matched: "green",
  relocated: "amber",
  elsewhere: "amber",
  not_found: "red",
  image_read: "teal",
  pdf_unverified: "amber",
};

function rowOf(loc: string) {
  const m = /!([A-Z]+)(\d+)$/.exec(loc);
  return m ? parseInt(m[2], 10) : null;
}

function Highlight({ text, quote }: { text: string; quote: string }) {
  const q = quote.trim();
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase().slice(0, 80)) : -1;
  if (i < 0) return <>{text}</>;
  const len = Math.min(q.length, text.length - i);
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded bg-yellow-200 px-0.5">{text.slice(i, i + len)}</mark>
      {text.slice(i + len)}
    </>
  );
}

export function EvidenceStatus({ ev }: { ev: Evidence }) {
  return <StatusBadge map={EVIDENCE} code={ev.status} tone={EV_TONE[ev.status] ?? "grey"} />;
}

export function EvidenceViewer({ ev }: { ev: Evidence }) {
  const [p, setP] = useState<Preview | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    loadPreview(ev.docId).then(setP, (e) => setErr(e.message));
  }, [ev.docId]);

  const fileUrl = `/api/documents/${encodeURIComponent(ev.docId)}/file`;
  if (err) return <p className="text-sm text-rose-700">{err}</p>;
  if (!p) return <p className="text-sm text-slate-600">Opening source…</p>;

  const head = (
    <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
      <a href={fileUrl} target="_blank" rel="noreferrer" className="font-medium text-blue-700 hover:underline">{p.document.filename}</a>
      <span className="text-slate-600">at</span>
      <code className="rounded bg-slate-100 px-1.5 text-xs">{ev.locator}</code>
      <EvidenceStatus ev={ev} />
    </div>
  );
  const quote = (
    <blockquote className="mb-2 border-l-4 border-yellow-400 bg-yellow-50 px-3 py-1.5 text-sm text-slate-800">
      “{ev.quote}”
    </blockquote>
  );

  if (p.format === "image") {
    return (
      <div>
        {head}
        {quote}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={fileUrl} alt={`Supplier document ${p.document.filename}`} className="max-h-[480px] w-full rounded border border-slate-200 object-contain" />
      </div>
    );
  }
  if (p.format === "pdf") {
    const page = /page\s*(\d+)/i.exec(ev.locator)?.[1] ?? "1";
    const unit = p.units.find((u) => u.locator.toLowerCase() === `page ${page}`);
    return (
      <div>
        {head}
        {quote}
        <iframe title={`${p.document.filename} page ${page}`} src={`${fileUrl}#page=${page}`} className="h-[420px] w-full rounded border border-slate-200" />
        {unit && (
          <details className="mt-2 text-xs">
            <summary className="cursor-pointer text-slate-600">Text of page {page}</summary>
            <pre className="mt-1 max-h-60 overflow-auto whitespace-pre-wrap font-mono text-xs"><Highlight text={unit.text} quote={ev.quote} /></pre>
          </details>
        )}
      </div>
    );
  }

  // Text-like formats: show the neighbourhood of the locator.
  let idx = p.units.findIndex((u) => u.locator === ev.locator);
  if (idx < 0) idx = p.units.findIndex((u) => u.text.toLowerCase().includes(ev.quote.toLowerCase().slice(0, 40)));
  const targetRow = rowOf(ev.locator);
  let shown: Unit[];
  if (p.format === "xlsx" && targetRow) {
    shown = p.units.filter((u) => {
      const r = rowOf(u.locator);
      return r !== null && Math.abs(r - targetRow) <= 2;
    });
  } else {
    const c = Math.max(idx, 0);
    shown = p.units.slice(Math.max(0, c - 4), c + 5);
  }
  if (p.format === "xlsx" && targetRow) {
    const byRow = new Map<number, Unit[]>();
    for (const u of shown) {
      const r = rowOf(u.locator)!;
      byRow.set(r, [...(byRow.get(r) ?? []), u]);
    }
    const colOf = (loc: string) => /!([A-Z]+)\d+$/.exec(loc)?.[1] ?? "";
    const cols = [...new Set(shown.map((u) => colOf(u.locator)))].sort((a, b) => a.length - b.length || a.localeCompare(b));
    return (
      <div>
        {head}
        {quote}
        <div className="overflow-auto rounded border border-slate-200">
          <table className="w-full text-[12px]">
            <thead className="bg-slate-100"><tr><th className="px-1.5 py-1 text-left text-slate-600">{ev.locator.split("!")[0]}</th>{cols.map((c) => <th key={c} className="px-1.5 py-1 text-left text-slate-600">{c}</th>)}</tr></thead>
            <tbody>
              {[...byRow.entries()].sort((a, b) => a[0] - b[0]).map(([r, us]) => (
                <tr key={r} className={r === targetRow ? "bg-yellow-100" : ""}>
                  <td className="px-1.5 py-1 text-slate-600">{r}</td>
                  {cols.map((c) => {
                    const u = us.find((x) => colOf(x.locator) === c);
                    const bad = u?.formula && u.computed !== undefined && u.computed !== null && u.cached !== undefined && Math.abs(u.computed - u.cached) > 1e-6;
                    return (
                      <td key={c} className={"px-1.5 py-1 align-top " + (u?.locator === ev.locator ? "font-semibold ring-2 ring-yellow-500 ring-inset" : "") + (bad ? " text-rose-700" : "")} title={u?.formula ? `=${u.formula.replace(/^=/, "")}${u.computed !== undefined && u.computed !== null ? ` → ${u.computed}` : ""}` : undefined}>
                        {u?.text}
                        {bad && <div className="text-xs">={u!.formula!.replace(/^=/, "")} → {u!.computed}</div>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }
  return (
    <div>
      {head}
      {quote}
      <div className="max-h-[380px] overflow-auto rounded border border-slate-200 bg-slate-50 p-2 font-mono text-[12px] leading-5">
        {shown.length === 0 && <p className="text-slate-600">Location not found in the parsed document.</p>}
        {shown.map((u) => {
          const hit = u.locator === ev.locator || (p.format === "xlsx" && rowOf(u.locator) === targetRow);
          return (
            <div key={u.locator} className={hit ? "rounded bg-yellow-100" : ""}>
              <span className="mr-2 inline-block min-w-16 text-slate-400">{u.locator}</span>
              {hit ? <Highlight text={u.text} quote={ev.quote} /> : u.text}
              {u.formula && (
                <span className={u.computed !== undefined && u.computed !== null && u.cached !== undefined && Math.abs(u.computed - u.cached) > 1e-6 ? "ml-2 text-rose-700" : "ml-2 text-slate-600"}>
                  ={u.formula.replace(/^=/, "")}
                  {u.computed !== undefined && u.computed !== null ? ` → ${u.computed}` : ""}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
