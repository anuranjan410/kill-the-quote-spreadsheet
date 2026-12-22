"use client";

import { useState } from "react";
import { Button, Card, PageIntro, PageTitle, Ready } from "@/components/ui";
import { useWorkspace } from "@/components/workspace";
import { draftProblems, type RfqDraft } from "@/lib/copilot/validate";

// Starting points a reviewer can try. Each one exercises something different in the copilot.
const PRESETS: { label: string; hint: string; need: string }[] = [
  {
    label: "Packaging for a plant",
    hint: "Complete request: lines, rules, terms",
    need: "We need corrugated packaging for the Chakan plant for Q1: master cartons for front-load washing machines (5-ply, about 4,000 a month), fridge trays (7-ply, 2,500 a month) and edge protectors. ISO 9001 suppliers only, delivery within 3 weeks of PO, 60-day payment. Invite our usual packaging vendors. Quotes due in two weeks.",
  },
  {
    label: "Vague request",
    hint: "Watch it ask instead of inventing",
    need: "Need boxes for the new dishwasher line, roughly the usual quantity. Get quotes quickly.",
  },
  {
    label: "Urgent single item",
    hint: "Tight timeline, one line",
    need: "Urgent: 20,000 3-ply mailer boxes 400x300x150 mm for spare-parts dispatch, delivered to the Pune warehouse within 10 days. Quotes by Friday. Payment 30 days is fine for this one.",
  },
  {
    label: "Spec-heavy request",
    hint: "GSM, BF and test reports as rules",
    need: "7-ply heavy-duty cartons for refrigerator export packing, 230/150/180/150/180/150/230 GSM, 26 BF, moisture-resistant coating, BCT test report mandatory with every lot, 6,000 per quarter. Only suppliers within 300 km of Chakan.",
  },
  {
    label: "Not packaging",
    hint: "See how it handles out-of-scope",
    need: "We need 200 office chairs and 50 standing desks for the new Pune office by March.",
  },
];

const today = () => new Date().toISOString().slice(0, 10);

/** Whole number, Indian or Western commas allowed. Anything else is NaN so release stays blocked. */
const parseQty = (raw: string) => (/^\s*\d[\d,]*\s*$/.test(raw) ? parseInt(raw.replace(/[,\s]/g, ""), 10) : raw.trim() ? Number.NaN : 0);
const qtyHint = (raw: string): string | null => {
  const t = raw.trim();
  if (!t || /^\d[\d,]*$/.test(t)) return null;
  if (/^-/.test(t)) return "Quantity can't be negative.";
  if (/^\d[\d,]*\.\d+$/.test(t)) return "Use a whole number of units.";
  return "Enter a number, e.g. 12,000.";
};
const MAX_NEED = 4000;

function Copilot() {
  const { view, api, refresh } = useWorkspace();
  const [need, setNeed] = useState("");
  const [draft, setDraft] = useState<RfqDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [released, setReleased] = useState(false);

  async function make() {
    if (draft && !released && !window.confirm("Replace the current draft? Your edits to it will be lost.")) return;
    setBusy(true);
    setErr(null);
    setDone(null);
    try {
      const r = await api<{ draft: RfqDraft }>("/api/copilot", { action: "draft", need });
      setDraft(r.draft);
      setConfirmed(false);
      setReleased(false);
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
      const r = await api<{ queued: number }>("/api/copilot", { action: "release", draft, assumptionsConfirmed: confirmed });
      setDone(`${r.queued} invitation(s) placed in the outbox (see Inbox → Outbox). Nothing was emailed: sending is a stub in this prototype.`);
      setReleased(true);
      await refresh();
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  const upd = (patch: Partial<RfqDraft>) => draft && setDraft({ ...draft, ...patch });
  const [qtyRaw, setQtyRaw] = useState<Record<number, string>>({});
  const setLine = (i: number, patch: Partial<RfqDraft["lines"][number]>) => draft && upd({ lines: draft.lines.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const addLine = () => draft && upd({ lines: [...draft.lines, { id: `L${String(draft.lines.length + 1).padStart(2, "0")}`, description: "", spec: "", uom: "pcs", qty: 0 }] });
  const removeLine = (i: number) => {
    setQtyRaw({}); // indexes shift after a removal
    removeLineAt(i);
  };
  const removeLineAt = (i: number) => draft && upd({ lines: draft.lines.filter((_, j) => j !== i).map((l, j) => ({ ...l, id: `L${String(j + 1).padStart(2, "0")}` })) });

  const problems = draft ? draftProblems(draft, today(), confirmed) : [];
  const cellInput = "w-full rounded border border-transparent bg-transparent px-1 py-0.5 hover:border-slate-300 focus:border-slate-400 focus:bg-white";
  const needLen = need.trim().length;

  return (
    <div className="mx-auto max-w-5xl">
      <PageTitle title="RFx copilot" sub="Describe what you need in plain words. Claude drafts the RFQ (lines, mandatory questions with pass rules, terms, suppliers, timeline) and lists what it had to assume. You edit, then release. Releasing only writes to the outbox." />
      <PageIntro purpose="Turn a plain description of what you need into a draft request for quotes (RFQ) that suppliers can answer." next="Describe the need, create the draft, check every assumption, then release it to suppliers." />
      <p className="mb-3 text-sm text-slate-700"><span aria-hidden="true">✎ </span>The draft is a suggestion from the AI. A person must review and edit it before it is released. Release only places invitations in the outbox, nothing is emailed in this prototype.</p>
      <Card className="p-4">
        <p className="text-sm font-medium">Start from an example</p>
        <div className="mt-1 flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" onClick={() => setNeed(p.need)} className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-left text-sm hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600" title={p.need}>
              <span className="font-medium">{p.label}</span> <span className="text-xs text-slate-600">· {p.hint}</span>
            </button>
          ))}
        </div>
        <label htmlFor="need" className="mt-3 block text-sm font-medium">What do you need to buy?</label>
        <textarea id="need" value={need} maxLength={MAX_NEED} onChange={(e) => setNeed(e.target.value)} rows={4} aria-describedby="need-help" className="mt-1 w-full rounded-md border border-slate-300 p-2 text-sm" placeholder="Items, rough quantities, quality rules, delivery, payment terms, who to invite, when quotes are due" />
        <p id="need-help" className="text-xs text-slate-600">
          {needLen < 20 ? `Write at least 20 characters (${needLen} so far). The more you say, the less the copilot has to assume.` : `${need.length}/${MAX_NEED} characters`}
        </p>
        <div className="mt-2 flex gap-2">
          <Button kind="primary" disabled={busy || needLen < 20} onClick={make}>{busy ? "Drafting… (20–60 s)" : draft ? "Draft again" : "Draft RFQ"}</Button>
          {need && <Button kind="ghost" onClick={() => setNeed("")}>Clear</Button>}
        </div>
        {err && <p role="alert" className="mt-2 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-800">{err}</p>}
      </Card>

      {draft && (
        <div className="mt-4 space-y-4">
          <Card className="p-4">
            <input aria-label="RFQ title" value={draft.title} onChange={(e) => upd({ title: e.target.value })} className="w-full text-lg font-semibold outline-none" />
            <p className="text-sm text-slate-700">{draft.summary}</p>
            <div className="mt-2 flex flex-wrap gap-3 text-sm">
              {(["issue", "clarificationsBy", "closes"] as const).map((k) => (
                <label key={k} className="flex items-center gap-1">
                  <span className="text-slate-600">{k === "issue" ? "Issue" : k === "closes" ? "Closes" : "Clarifications by"}</span>
                  <input type="date" value={draft.timeline[k]} onChange={(e) => upd({ timeline: { ...draft.timeline, [k]: e.target.value } })} className="rounded border border-slate-300 px-1 py-0.5" />
                </label>
              ))}
            </div>
          </Card>
          {draft.openQuestionsForBuyer.length > 0 && (
            <Card className="border-amber-300 bg-amber-50 p-4">
              <h2 className="font-semibold text-amber-900">The copilot had to assume these. Please check them.</h2>
              <ul className="mt-1 list-disc pl-5 text-sm text-amber-900">{draft.openQuestionsForBuyer.map((q) => <li key={q}>{q}</li>)}</ul>
              <label className="mt-2 flex items-center gap-2 text-sm font-medium text-amber-900">
                <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> I have checked these and edited the draft where needed
              </label>
            </Card>
          )}
          <Card className="overflow-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">RFQ line items</caption>
              <thead className="bg-slate-100 text-left"><tr><th className="px-2 py-1.5">Line</th><th className="px-2 py-1.5">Description</th><th className="px-2 py-1.5">Spec</th><th className="px-2 py-1.5">UOM</th><th className="px-2 py-1.5 text-right">Qty</th><th className="px-2 py-1.5"><span className="sr-only">Remove</span></th></tr></thead>
              <tbody>
                {draft.lines.map((l, i) => (
                  <tr key={i} className="border-t border-slate-100">
                    <td className="px-2 py-1 font-medium">{l.id}</td>
                    {(["description", "spec", "uom"] as const).map((k) => (
                      <td key={k} className="px-1 py-0.5"><input aria-label={`${l.id} ${k}`} className={cellInput} value={l[k]} onChange={(e) => setLine(i, { [k]: e.target.value })} /></td>
                    ))}
                    <td className="px-1 py-0.5">
                      {/* Keep what was typed; never silently change "-500" to 500 or blank out text. */}
                      <input aria-label={`${l.id} quantity`} aria-invalid={!!qtyHint(qtyRaw[i] ?? String(l.qty || ""))} aria-describedby={`qty-${i}`} className={cellInput + " text-right"} inputMode="numeric" value={qtyRaw[i] ?? (l.qty ? String(l.qty) : "")} placeholder="0" onChange={(e) => { const raw = e.target.value; setQtyRaw({ ...qtyRaw, [i]: raw }); setLine(i, { qty: parseQty(raw) }); }} />
                      {qtyHint(qtyRaw[i] ?? "") && <span id={`qty-${i}`} role="alert" className="block text-xs text-rose-700">{qtyHint(qtyRaw[i] ?? "")}</span>}
                    </td>
                    <td className="px-1"><Button small kind="ghost" title={`Remove ${l.id}`} onClick={() => removeLine(i)}>✕<span className="sr-only">Remove {l.id}</span></Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="border-t border-slate-100 p-2"><Button small onClick={addLine}>+ Add line</Button></div>
          </Card>
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="p-4">
              <h2 className="font-semibold">Supplier questionnaire</h2>
              <p className="mt-1 text-xs text-slate-600">A mandatory question excludes any supplier that fails it. Untick anything you did not ask for.</p>
              <ul className="mt-2 space-y-2 text-sm">
                {draft.questions.map((q, i) => (
                  <li key={q.id}>
                    <div className="flex items-start gap-2">
                      <span className="flex-1"><b>{q.id}</b> {q.text}</span>
                      <Button small kind="ghost" aria-label={`Remove ${q.id}`} onClick={() => upd({ questions: draft.questions.filter((_, j) => j !== i) })}>Remove</Button>
                    </div>
                    <label className="mt-0.5 flex items-center gap-2 text-xs">
                      <input type="checkbox" checked={q.mandatory} onChange={(e) => upd({ questions: draft.questions.map((x, j) => (j === i ? { ...x, mandatory: e.target.checked } : x)) })} />
                      Mandatory (a supplier who fails it is not eligible)
                    </label>
                    <label className="mt-0.5 flex flex-col text-xs text-slate-700">
                      Pass rule
                      <input value={q.rule} onChange={(e) => upd({ questions: draft.questions.map((x, j) => (j === i ? { ...x, rule: e.target.value } : x)) })} className="rounded border border-slate-300 px-2 py-0.5 text-sm" />
                    </label>
                  </li>
                ))}
              </ul>
            </Card>
            <Card className="p-4">
              <h2 className="font-semibold">Terms</h2>
              <ul className="mt-2 space-y-1 text-sm">
                {draft.terms.map((t, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <label className="sr-only" htmlFor={`term-${i}`}>Term {i + 1}</label>
                    <input id={`term-${i}`} value={t} onChange={(e) => upd({ terms: draft.terms.map((x, j) => (j === i ? e.target.value : x)) })} className="flex-1 rounded border border-slate-300 px-2 py-0.5" />
                    <Button small kind="ghost" aria-label={`Remove term ${i + 1}`} onClick={() => upd({ terms: draft.terms.filter((_, j) => j !== i) })}>Remove</Button>
                  </li>
                ))}
              </ul>
              <h2 className="mt-3 font-semibold">Invite</h2>
              <div className="mt-1 space-y-1 text-sm">
                {view!.computed.suppliers.map((s) => (
                  <label key={s.supplier.id} className="flex items-center gap-2">
                    <input type="checkbox" checked={draft.suppliers.includes(s.supplier.id)} onChange={(e) => upd({ suppliers: e.target.checked ? [...draft.suppliers, s.supplier.id] : draft.suppliers.filter((x) => x !== s.supplier.id) })} />
                    {s.supplier.name} <span className="text-xs text-slate-600">{s.supplier.email}</span>
                  </label>
                ))}
              </div>
            </Card>
          </div>
          <Card className="p-4">
            <h2 className="font-semibold">Invitation email</h2>
            <input aria-label="Email subject" value={draft.coverEmail.subject} onChange={(e) => upd({ coverEmail: { ...draft.coverEmail, subject: e.target.value } })} className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1 text-sm" />
            <textarea aria-label="Email body" value={draft.coverEmail.body} onChange={(e) => upd({ coverEmail: { ...draft.coverEmail, body: e.target.value } })} rows={8} className="mt-2 w-full rounded-md border border-slate-300 p-2 text-sm" />
            {problems.length > 0 && !released && (
              <div role="status" className="mt-2 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
                <p className="font-medium">Fix before releasing ({problems.length}):</p>
                <ul className="mt-1 list-disc pl-5">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
              </div>
            )}
            <div className="mt-2 flex items-center gap-3">
              <Button kind="primary" disabled={problems.length > 0 || released} onClick={release}>
                {released ? "Released" : `Release to ${draft.suppliers.length} supplier(s)`}
              </Button>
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
