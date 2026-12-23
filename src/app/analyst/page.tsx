"use client";

import { useEffect, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { resolveCitation, type CitationData } from "@/lib/analyst/cite";
import type { Artifact } from "@/lib/analyst/tools";
import type { Cell } from "@/lib/compute";
import { CellDrawer } from "@/components/cell-drawer";
import { Badge, Button, Card, PageIntro, PageTitle, Ready } from "@/components/ui";
import { inrBig, supplierName, useWorkspace } from "@/components/workspace";

interface Msg {
  role: "user" | "assistant";
  text: string;
  artifacts?: Artifact[];
  toolCalls?: { name: string; input: unknown; ms: number; error?: string }[];
  meta?: string;
}

const SUGGESTIONS = [
  "Split the award to get the cheapest price per line, but only among suppliers who cleared the quality questionnaire. What do we exclude and why?",
  "Which supplier is cheapest overall, and is that a fair comparison?",
  "What would MetroPack's quote look like at ₹84 to the dollar?",
  "Chart the comparable value by supplier and show what each total covers.",
  "Give me the award with at most two suppliers and export it to Excel.",
  "What's still blocking a decision, and what should I ask each supplier?",
];
const COLORS = ["#2563eb", "#059669", "#d97706", "#7c3aed", "#dc2626"];

const CHIP = "mx-0.5 rounded px-1 text-xs";

/** A source chip the reader can follow. Code checks the citation against live data first. */
function Source({ token, data, onOpen }: { token: string; data: CitationData; onOpen: (s: string, l: string) => void }) {
  const { view } = useWorkspace();
  const c = resolveCitation(token, data);
  const short = (id: string) => supplierName(view, id).split(" ")[0];
  if (!c || c.kind === "not_found")
    return (
      <span title="The analyst cited a source that is not in the data. Treat this claim as unchecked." className={`${CHIP} bg-rose-100 text-rose-900 line-through`}>
        {token.replace(/^\[S:|\]$/g, "")}
        <span className="sr-only"> (source not found)</span>
      </span>
    );
  if (c.kind === "cell")
    return (
      <button type="button" aria-label={`Source: ${short(c.supplierId)}·${c.lineId}, open the evidence`} onClick={() => onOpen(c.supplierId, c.lineId)} className={`${CHIP} bg-slate-200 text-slate-800 underline decoration-dotted hover:bg-slate-300 focus-visible:outline-2 focus-visible:outline-blue-600`}>
        {short(c.supplierId)}·{c.lineId}
      </button>
    );
  const href = c.kind === "question" ? `/compare#q-${c.questionId}` : "/compare";
  const what = c.kind === "question" ? `${short(c.supplierId)}·${c.questionId}, open the questionnaire` : `${short(c.supplierId)}, open the comparison`;
  return (
    <a href={href} aria-label={`Source: ${what}`} className={`${CHIP} bg-slate-200 text-slate-800 underline decoration-dotted hover:bg-slate-300`}>
      {short(c.supplierId)}
      {c.kind === "question" ? `·${c.questionId}` : ""}
    </a>
  );
}

function RichText({ text, onOpen }: { text: string; onOpen: (s: string, l: string) => void }) {
  const { view } = useWorkspace();
  const c = view!.computed;
  const data: CitationData = {
    supplierIds: c.suppliers.map((s) => s.supplier.id),
    lineIds: c.lines.map((r) => r.line.id),
    questionIds: view!.rfq.questions.map((q) => q.id),
    hasCell: (s, l) => !!c.lines.find((r) => r.line.id === l)?.cells[s],
  };
  return (
    <div className="space-y-1.5 text-sm leading-6">
      {text.split(/\n{1,}/).map((para, i) => {
        const bullet = /^\s*[-*•]\s+/.test(para);
        const num = /^\s*\d+[.)]\s+/.test(para);
        const body = para.replace(/^\s*([-*•]|\d+[.)])\s+/, "");
        const parts = body.split(/(\*\*[^*]+\*\*|\[S:[^\]]+\])/g).map((p, j) => {
          if (p.startsWith("**")) return <b key={j}>{p.slice(2, -2)}</b>;
          if (/^\[S:[^\]]+\]$/.test(p)) return <Source key={j} token={p} data={data} onOpen={onOpen} />;
          return <span key={j}>{p}</span>;
        });
        if (/^#+\s/.test(para)) return <p key={i} className="font-semibold">{para.replace(/^#+\s/, "")}</p>;
        return bullet || num ? <p key={i} className="pl-4 -indent-3">{bullet ? "• " : body === para ? "" : para.match(/^\s*\d+/)![0] + ". "}{parts}</p> : <p key={i}>{parts}</p>;
      })}
    </div>
  );
}

function ArtifactView({ a }: { a: Artifact }) {
  const { view } = useWorkspace();
  if (a.kind === "export") return <a className="inline-flex rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-500" href={a.url}>⬇ {a.title} (.xlsx)</a>;
  if (a.kind === "scenario") {
    const s = a.scenario;
    return (
      <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm">
        <p className="font-medium">{a.title}: <span className="tabular">{inrBig(s.total)}</span> {s.hypothetical && <Badge tone="teal">HYPOTHETICAL</Badge>}</p>
        <p className="text-xs text-slate-600">{s.coverageLine}</p>
        <p className="text-xs text-slate-600">{s.supplierTotals.map((t) => `${supplierName(view, t.supplierId)}: ${t.lines} lines`).join(" · ")}</p>
      </div>
    );
  }
  const warn = a.grounding.ungrounded.length > 0 && (
    <p className="mt-1 text-xs text-amber-800">⚠ {a.grounding.ungrounded.length} of {a.grounding.checked} numbers here did not appear in any tool result: {a.grounding.ungrounded.slice(0, 5).join(", ")}</p>
  );
  if (a.kind === "table") {
    return (
      <div>
        <p className="mb-1 text-sm font-medium">{a.title}</p>
        <div className="overflow-auto rounded-md border border-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-slate-100"><tr>{a.columns.map((c) => <th key={c} className="px-2 py-1 text-left">{c}</th>)}</tr></thead>
            <tbody>
              {a.rows.map((r, i) => (
                <tr key={i} className="border-t border-slate-100">{r.map((v, j) => <td key={j} className={typeof v === "number" ? "px-2 py-1 text-right tabular" : "px-2 py-1"}>{typeof v === "number" ? v.toLocaleString("en-IN", { maximumFractionDigits: 2 }) : v}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
        {warn}
      </div>
    );
  }
  const data = a.x.map((x, i) => Object.fromEntries([["x", x], ...a.series.map((s) => [s.name, s.values[i]])]));
  const fmt = (v: number) => (Math.abs(v) >= 1e5 ? `${(v / 1e5).toLocaleString("en-IN", { maximumFractionDigits: 1 })}L` : v.toLocaleString("en-IN"));
  return (
    <figure>
      <figcaption className="mb-1 text-sm font-medium">{a.title} <span className="font-normal text-slate-600">({a.unit})</span></figcaption>
      <div className="h-72 w-full rounded-md border border-slate-200 bg-white p-2">
        <ResponsiveContainer width="100%" height="100%">
          {a.chartType === "line" ? (
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="x" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={fmt} tick={{ fontSize: 11 }} width={60} />
              <Tooltip formatter={(v) => Number(v).toLocaleString("en-IN")} />
              <Legend />
              {a.series.map((s, i) => <Line key={s.name} dataKey={s.name} stroke={COLORS[i % COLORS.length]} strokeWidth={2} />)}
            </LineChart>
          ) : (
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="x" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={fmt} tick={{ fontSize: 11 }} width={60} />
              <Tooltip formatter={(v) => Number(v).toLocaleString("en-IN")} />
              {a.series.length > 1 && <Legend />}
              {a.series.map((s, i) => <Bar key={s.name} dataKey={s.name} fill={COLORS[i % COLORS.length]} stackId={a.chartType === "stacked_bar" ? "a" : undefined} />)}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
      {warn}
    </figure>
  );
}

function Analyst() {
  const { api, view, role } = useWorkspace();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [open, setOpen] = useState<{ s: string; l: string } | null>(null);
  const openCell: Cell | null = open ? (view!.computed.lines.find((r) => r.line.id === open.l)?.cells[open.s] ?? null) : null;
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, busy]);

  async function ask(question: string) {
    if (!question.trim() || busy) return;
    const history = msgs.map((m) => ({ role: m.role, text: m.text }));
    setMsgs((m) => [...m, { role: "user", text: question }]);
    setQ("");
    setBusy(true);
    try {
      const r = await api<{ text: string; artifacts: Artifact[]; toolCalls: Msg["toolCalls"]; iterations: number; usage: { input: number; output: number } }>("/api/analyst", { question, history });
      setMsgs((m) => [...m, { role: "assistant", text: r.text, artifacts: r.artifacts, toolCalls: r.toolCalls, meta: `${r.iterations} step(s) · ${r.toolCalls?.length ?? 0} tool call(s)` }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: "assistant", text: `Sorry, that failed: ${(e as Error).message}` }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageTitle title="Ask the analyst" sub="Claude answers from the live comparison by calling the same code the screens use. It does no arithmetic of its own: totals come from tools, and charts are checked against tool results." right={msgs.length > 0 && <Button kind="ghost" onClick={() => setMsgs([])}>New conversation</Button>} />
      <PageIntro purpose="Ask questions about the quotes in plain words. Answers use the same figures as the Comparison and Award pages." next="Pick an example question or type your own, then open a source chip to check any number." />
      <p className="mb-3 text-xs text-slate-700"><span className="font-semibold">How answers are made: </span>figures are calculated by the app, not by the AI. The AI explains them, and each figure shows its source where one exists. A struck-through source means it was not found, so treat that claim as unchecked.</p>
      {msgs.length === 0 && <p className="mb-1 text-sm font-medium">Example questions (click one to ask it)</p>}
      {msgs.length === 0 && (
        <div className="grid gap-2 sm:grid-cols-2">
          {SUGGESTIONS.map((s) => (
            <button key={s} onClick={() => ask(s)} className="rounded-lg border border-slate-200 bg-white p-3 text-left text-sm hover:border-slate-400">{s}</button>
          ))}
        </div>
      )}
      <div className="space-y-4">
        {msgs.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="ml-auto max-w-[85%] rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">{m.text}</div>
          ) : (
            <Card key={i} className="space-y-3 p-4">
              <RichText text={m.text} onOpen={(s, l) => setOpen({ s, l })} />
              {m.artifacts?.filter((a) => a.kind !== "scenario").map((a, j) => <ArtifactView key={j} a={a} />)}
              {m.toolCalls && m.toolCalls.length > 0 && (
                <details className="text-xs text-slate-600">
                  <summary className="cursor-pointer">How this was answered · {m.meta}</summary>
                  <ol className="mt-1 list-decimal space-y-0.5 pl-5">
                    {m.toolCalls.map((t, j) => (
                      <li key={j}><code>{t.name}</code> {JSON.stringify(t.input) !== "{}" && <code className="text-slate-400">{JSON.stringify(t.input).slice(0, 160)}</code>} · {t.ms} ms {t.error && <span className="text-rose-700">error: {t.error}</span>}</li>
                    ))}
                  </ol>
                </details>
              )}
            </Card>
          ),
        )}
        {busy && <p className="text-sm text-slate-600" aria-live="polite">Analyst is working… (calls tools, usually 15–60 s)</p>}
        <div ref={end} />
      </div>
      {openCell && <CellDrawer key={openCell.supplierId + openCell.rfqLineId + role} cell={openCell} onClose={() => setOpen(null)} />}
      <form className="sticky bottom-0 mt-4 flex gap-2 bg-slate-50 py-3" onSubmit={(e) => (e.preventDefault(), ask(q))}>
        <label htmlFor="ask" className="sr-only">Question</label>
        <input id="ask" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask about prices, suppliers, scenarios…" className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm" disabled={busy} />
        <Button type="submit" kind="primary" disabled={busy || !q.trim()}>Ask</Button>
      </form>
    </div>
  );
}

export default function Page() {
  return (
    <Ready>
      <Analyst />
    </Ready>
  );
}
