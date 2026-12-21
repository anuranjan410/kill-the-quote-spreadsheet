"use client";

import { useState } from "react";
import { Badge, Button, Card, PageTitle, Ready } from "@/components/ui";
import { useWorkspace } from "@/components/workspace";

interface Draft {
  title: string;
  summary: string;
  lines: { id: string; description: string; spec: string; uom: string; qty: number }[];
  questions: { id: string; text: string; mandatory: boolean; rule: string }[];
  terms: string[];
  suppliers: string[];
  timeline: { issue: string; clarificationsBy: string; closes: string };
  openQuestionsForBuyer: string[];
  coverEmail: { subject: string; body: string };
}

const EXAMPLE = `We need corrugated packaging for the Chakan plant for Q1: master cartons for front-load washing machines (5-ply, about 4,000 a month), fridge trays (7-ply, 2,500 a month) and edge protectors. ISO 9001 suppliers only, delivery within 3 weeks of PO, 60-day payment. Invite our usual packaging vendors. Quotes due in two weeks.`;

function Copilot() {
  const { view, api, refresh } = useWorkspace();
  const [need, setNeed] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function make() {
    setBusy(true);
    setErr(null);
    setDone(null);
    try {
      const r = await api<{ draft: Draft }>("/api/copilot", { action: "draft", need });
      setDraft(r.draft);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function release() {
    if (!draft) return;
    setErr(null);
    try {
      const r = await api<{ queued: number }>("/api/copilot", { action: "release", draft });
      setDone(`${r.queued} invitation(s) placed in the outbox. Nothing was emailed (stub).`);
      await refresh();
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  const upd = (patch: Partial<Draft>) => draft && setDraft({ ...draft, ...patch });
  const cellInput = "w-full rounded border border-transparent bg-transparent px-1 py-0.5 hover:border-slate-300 focus:border-slate-400 focus:bg-white";

  return (
    <div className="mx-auto max-w-5xl">
      <PageTitle title="RFx copilot" sub="Describe what you need in plain words. Claude drafts the RFQ (lines, mandatory questions with pass rules, terms, suppliers, timeline) and lists what it had to assume. You edit, then release. Releasing only writes to the outbox." />
      <Card className="p-4">
        <label htmlFor="need" className="text-sm font-medium">What do you need to buy?</label>
        <textarea id="need" value={need} onChange={(e) => setNeed(e.target.value)} rows={4} className="mt-1 w-full rounded-md border border-slate-300 p-2 text-sm" placeholder={EXAMPLE} />
        <div className="mt-2 flex gap-2">
          <Button kind="primary" disabled={busy || need.trim().length < 10} onClick={make}>{busy ? "Drafting… (20–60 s)" : "Draft RFQ"}</Button>
          <Button kind="ghost" onClick={() => setNeed(EXAMPLE)}>Use example</Button>
        </div>
        {err && <p role="alert" className="mt-2 text-sm text-rose-700">{err}</p>}
      </Card>

      {draft && (
        <div className="mt-4 space-y-4">
          <Card className="p-4">
            <input aria-label="RFQ title" value={draft.title} onChange={(e) => upd({ title: e.target.value })} className="w-full text-lg font-semibold outline-none" />
            <p className="text-sm text-slate-700">{draft.summary}</p>
            <p className="mt-1 text-xs text-slate-500">Issue {draft.timeline.issue} · clarifications by {draft.timeline.clarificationsBy} · closes {draft.timeline.closes}</p>
          </Card>
          {draft.openQuestionsForBuyer.length > 0 && (
            <Card className="border-amber-300 bg-amber-50 p-4">
              <h2 className="font-semibold text-amber-900">Copilot needs you to confirm</h2>
              <ul className="mt-1 list-disc pl-5 text-sm text-amber-900">{draft.openQuestionsForBuyer.map((q) => <li key={q}>{q}</li>)}</ul>
            </Card>
          )}
          <Card className="overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-100 text-left"><tr><th className="px-2 py-1.5">Line</th><th className="px-2 py-1.5">Description</th><th className="px-2 py-1.5">Spec</th><th className="px-2 py-1.5">UOM</th><th className="px-2 py-1.5 text-right">Qty</th></tr></thead>
              <tbody>
                {draft.lines.map((l, i) => (
                  <tr key={i} className="border-t border-slate-100">
                    <td className="px-2 py-1 font-medium">{l.id}</td>
                    {(["description", "spec", "uom"] as const).map((k) => (
                      <td key={k} className="px-1 py-0.5"><input aria-label={`${l.id} ${k}`} className={cellInput} value={l[k]} onChange={(e) => upd({ lines: draft.lines.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)) })} /></td>
                    ))}
                    <td className="px-1 py-0.5"><input aria-label={`${l.id} quantity`} className={cellInput + " text-right"} inputMode="numeric" value={l.qty} onChange={(e) => upd({ lines: draft.lines.map((x, j) => (j === i ? { ...x, qty: Number(e.target.value) || 0 } : x)) })} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="p-4">
              <h2 className="font-semibold">Supplier questionnaire</h2>
              <ul className="mt-2 space-y-1.5 text-sm">{draft.questions.map((q) => <li key={q.id}><b>{q.id}</b> {q.text} {q.mandatory && <Badge tone="red">mandatory</Badge>}<div className="text-xs text-slate-500">Pass rule: {q.rule}</div></li>)}</ul>
            </Card>
            <Card className="p-4">
              <h2 className="font-semibold">Terms</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{draft.terms.map((t) => <li key={t}>{t}</li>)}</ul>
              <h2 className="mt-3 font-semibold">Invite</h2>
              <div className="mt-1 space-y-1 text-sm">
                {view!.computed.suppliers.map((s) => (
                  <label key={s.supplier.id} className="flex items-center gap-2">
                    <input type="checkbox" checked={draft.suppliers.includes(s.supplier.id)} onChange={(e) => upd({ suppliers: e.target.checked ? [...draft.suppliers, s.supplier.id] : draft.suppliers.filter((x) => x !== s.supplier.id) })} />
                    {s.supplier.name} <span className="text-xs text-slate-500">{s.supplier.email}</span>
                  </label>
                ))}
              </div>
            </Card>
          </div>
          <Card className="p-4">
            <h2 className="font-semibold">Invitation email</h2>
            <input aria-label="Email subject" value={draft.coverEmail.subject} onChange={(e) => upd({ coverEmail: { ...draft.coverEmail, subject: e.target.value } })} className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1 text-sm" />
            <textarea aria-label="Email body" value={draft.coverEmail.body} onChange={(e) => upd({ coverEmail: { ...draft.coverEmail, body: e.target.value } })} rows={8} className="mt-2 w-full rounded-md border border-slate-300 p-2 text-sm" />
            <div className="mt-2 flex items-center gap-3">
              <Button kind="primary" disabled={!draft.suppliers.length} onClick={release}>Release to {draft.suppliers.length} supplier(s)</Button>
              {done && <p role="status" className="text-sm text-emerald-700">{done}</p>}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <Ready>
      <Copilot />
    </Ready>
  );
}
