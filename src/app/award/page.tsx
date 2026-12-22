"use client";

import { useCallback, useEffect, useState } from "react";
import { awardDrift } from "@/lib/award/drift";
import { evidenceGate, evidenceLevels, type EvidenceLevels } from "@/lib/award/evidence";
import type { ScenarioParams, ScenarioResult } from "@/lib/award/scenarios";
import { Badge, Button, Card, PageIntro, PageTitle, qualTone, Ready, StatusBadge } from "@/components/ui";
import { QUALIFICATION } from "@/lib/copy/labels";
import { AwardSummary } from "@/components/award-summary";
import { inr, inrBig, supplierName, useWorkspace, when } from "@/components/workspace";

function Award() {
  const { view, api, refresh, role, actor } = useWorkspace();
  const [p, setP] = useState<ScenarioParams>({ qualification: "pass_only", applyCapacity: true, includePartial: true, maxSuppliers: null, excludeSuppliers: [] });
  const [r, setR] = useState<ScenarioResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [gate, setGate] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [ack, setAck] = useState(false);
  const [aiAck, setAiAck] = useState(false);
  const [comment, setComment] = useState<Record<string, string>>({});
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({});
  // Numeric what-if inputs: validate here so the buyer sees a plain message, not a schema error.
  const numberField = (key: "freightAllowancePct" | "hypotheticalUsdInr", raw: string, min: number, max: number, label: string) => {
    if (!raw.trim()) { setFieldErr((f) => ({ ...f, [key]: "" })); set({ [key]: null }); return; }
    const v = /^\s*\d+(\.\d+)?\s*$/.test(raw) ? parseFloat(raw) : NaN;
    if (Number.isNaN(v) || v < min || v > max) { setFieldErr((f) => ({ ...f, [key]: `${label}: enter a number from ${min} to ${max}.` })); return; }
    setFieldErr((f) => ({ ...f, [key]: "" }));
    set({ [key]: v });
  };
  const name = (id: string) => supplierName(view, id);
  const inputHash = view!.computed.inputHash;

  const run = useCallback(async (params: ScenarioParams) => {
    setErr(null);
    setGate([]);
    try {
      setR(await api<ScenarioResult>("/api/award", { action: "run", params }));
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [api]);
  useEffect(() => {
    // Fetch a fresh scenario whenever the comparison data changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    run(p);
    // re-run when the underlying data changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputHash]);

  const set = (patch: Partial<ScenarioParams>) => {
    const n = { ...p, ...patch };
    setP(n);
    run(n);
  };

  async function submit() {
    setErr(null);
    setGate([]);
    try {
      await api("/api/award", { action: "submit", params: p, note, exclusionsAcknowledged: ack, aiOnlyAcknowledged: aiAck });
      setNote("");
      setAck(false);
      setAiAck(false);
      await refresh();
    } catch (e) {
      const d = (e as Error & { data?: { gate?: string[] } }).data;
      if (d?.gate) setGate(d.gate);
      else setErr((e as Error).message);
    }
  }
  async function decide(id: string, decision: "APPROVED" | "REJECTED") {
    setErr(null);
    try {
      await api("/api/award", { action: "decide", id, decision, comment: comment[id] ?? "" });
      await refresh();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  const clean = Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== null && !(Array.isArray(v) && !v.length)));
  const exportUrl = `/api/export?params=${encodeURIComponent(JSON.stringify(clean))}`;
  const field = "rounded-md border border-slate-300 bg-white px-2 py-1 text-sm";

  return (
    <div>
      <PageTitle title="Award scenarios" sub="Code builds each scenario: cheapest eligible quote per line, then moves volume where a supplier's monthly capacity runs out, then (optionally) the best set of at most N suppliers. Humans submit and approve. This is a lowest-eligible-price scenario on quoted prices, ex-GST and ex-freight. Landed cost (freight, duties, payment terms) is not modelled; freight shows as a caveat." right={<a href={exportUrl} className="rounded-md bg-white px-3 py-1.5 text-sm font-medium ring-1 ring-slate-300 hover:bg-slate-50">Download this scenario (Excel)</a>} />
      <PageIntro purpose="Build an award scenario from the comparison, send it to finance, and record the decision." next="Check the decision summary, then submit with a note. Finance approves or rejects." />
      {r && <div className="mb-4"><AwardSummary r={r} computed={view!.computed} awards={view!.awards} name={name} /></div>}
      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <Card className="h-fit space-y-3 p-4 text-sm">
          <label className="flex flex-col gap-1">
            Who is eligible
            <select className={field} value={p.qualification} onChange={(e) => set({ qualification: e.target.value as ScenarioParams["qualification"] })}>
              <option value="pass_only">Only suppliers who passed the questionnaire</option>
              <option value="pass_and_review">Passed or still under review (what-if only)</option>
              <option value="any">Everyone, ignore questionnaire (what-if only)</option>
            </select>
          </label>
          <fieldset>
            <legend className="mb-1">Exclude suppliers</legend>
            {view!.computed.suppliers.map((s) => (
              <label key={s.supplier.id} className="flex min-h-7 items-center gap-2">
                <input type="checkbox" checked={p.excludeSuppliers?.includes(s.supplier.id) ?? false} onChange={(e) => set({ excludeSuppliers: e.target.checked ? [...(p.excludeSuppliers ?? []), s.supplier.id] : (p.excludeSuppliers ?? []).filter((x) => x !== s.supplier.id) })} />
                {s.supplier.name} <StatusBadge map={QUALIFICATION} code={s.qualification.status} tone={qualTone(s.qualification.status)} />
              </label>
            ))}
          </fieldset>
          <label className="flex flex-col gap-1">
            At most this many suppliers
            <select className={field} value={p.maxSuppliers ?? ""} onChange={(e) => set({ maxSuppliers: e.target.value ? parseInt(e.target.value, 10) : null })}>
              <option value="">No limit (split freely)</option>
              {[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <label className="flex min-h-7 items-center gap-2"><input type="checkbox" checked={p.applyCapacity ?? true} onChange={(e) => set({ applyCapacity: e.target.checked })} /> Respect stated monthly capacity</label>
          <label className="flex min-h-7 items-center gap-2"><input type="checkbox" checked={p.includePartial ?? true} onChange={(e) => set({ includePartial: e.target.checked })} /> Include amber prices (with caveats)</label>
          <label className="flex flex-col gap-1">
            Freight allowance for &quot;freight extra&quot; suppliers (%)
            <input className={field} inputMode="decimal" placeholder="none (0–30)" defaultValue={p.freightAllowancePct ?? ""} aria-invalid={!!fieldErr.freightAllowancePct} aria-describedby="freight-err" onChange={(e) => numberField("freightAllowancePct", e.target.value, 0, 30, "Freight allowance")} />
            {fieldErr.freightAllowancePct && <span id="freight-err" role="alert" className="text-xs text-rose-700">{fieldErr.freightAllowancePct}</span>}
          </label>
          <details>
            <summary className="cursor-pointer text-slate-600">What-ifs (can&apos;t be submitted)</summary>
            <div className="mt-2 space-y-2">
              <label className="flex min-h-7 items-center gap-2"><input type="checkbox" checked={p.applyConditionalDiscounts ?? false} onChange={(e) => set({ applyConditionalDiscounts: e.target.checked })} /> Apply conditional discounts if their condition is met</label>
              <label className="flex flex-col gap-1">
                Hypothetical ₹ per USD (unapproved)
                <input className={field} inputMode="decimal" placeholder="none (50–150)" defaultValue={p.hypotheticalUsdInr ?? ""} aria-invalid={!!fieldErr.hypotheticalUsdInr} aria-describedby="fx-err" onChange={(e) => numberField("hypotheticalUsdInr", e.target.value, 50, 150, "What-if rate")} />
                {fieldErr.hypotheticalUsdInr && <span id="fx-err" role="alert" className="text-xs text-rose-700">{fieldErr.hypotheticalUsdInr}</span>}
              </label>
            </div>
          </details>
        </Card>

        <div className="space-y-4">
          {err && <p role="alert" className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-800">{err}</p>}
          {r && (
            <>
              <Card className="p-4">
                <div className="flex flex-wrap items-baseline gap-3">
                  <p className="text-2xl font-semibold tabular">{inrBig(r.total)}</p>
                  {r.hypothetical && <Badge tone="teal">HYPOTHETICAL</Badge>}
                  {r.infeasible.length > 0 && <Badge tone="red">infeasible</Badge>}
                </div>
                <p className="text-sm text-slate-700">{r.coverageLine}</p>
                <div className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
                  {r.supplierTotals.map((s) => (
                    <div key={s.supplierId} className="rounded-md bg-slate-50 p-2">
                      <p className="font-medium">{name(s.supplierId)}</p>
                      <p className="tabular">{inrBig(s.value)} · {s.lines} lines</p>
                    </div>
                  ))}
                </div>
                <div className="mt-3 text-sm text-slate-700">
                  <p className="font-medium">
                    Compared with <span className="font-normal text-slate-600">(this scenario uses {r.supplierTotals.length} supplier{r.supplierTotals.length === 1 ? "" : "s"} for {r.allocation.length} lines)</span>
                  </p>
                  <ul className="list-disc pl-5">
                    {r.baselines.bestSingleSupplier && (
                      <li>
                        Best single supplier: {name(r.baselines.bestSingleSupplier.supplierId)} {inrBig(r.baselines.bestSingleSupplier.total)} ({r.baselines.bestSingleSupplier.linesCovered} lines)
                        {r.baselines.bestSingleSupplier.linesCovered === r.allocation.length && <Delta a={r.total} b={r.baselines.bestSingleSupplier.total} />}
                      </li>
                    )}
                    {r.baselines.cheapestPerLineNoCapacity !== null && <li>Cheapest per line ignoring capacity: {inrBig(r.baselines.cheapestPerLineNoCapacity)}</li>}
                    {r.baselines.lastYearRatesOnAwardedLines && (
                      <li>
                        Last year&apos;s contract rates on the same lines ({r.baselines.lastYearRatesOnAwardedLines.contractRef}): {inrBig(r.baselines.lastYearRatesOnAwardedLines.total)} over {r.baselines.lastYearRatesOnAwardedLines.lines} lines
                        {r.baselines.lastYearRatesOnAwardedLines.lines === r.allocation.length && <Delta a={r.total} b={r.baselines.lastYearRatesOnAwardedLines.total} />}
                        <div className="text-xs text-slate-600">An expired contract with no paper-price adjustment: a reference point, not a savings claim.</div>
                      </li>
                    )}
                  </ul>
                </div>
                {(r.excludedSuppliers.length > 0 || r.unawardable.length > 0 || r.capacityMoves.length > 0 || r.notes.length > 0 || r.infeasible.length > 0) && (
                  <div className="mt-3 space-y-1 text-sm">
                    {r.excludedSuppliers.map((e) => <p key={e.supplierId} className="text-slate-700">✕ {name(e.supplierId)} not eligible: {e.reason}</p>)}
                    {r.unawardable.map((u) => <p key={u.rfqLineId} className="text-rose-800">⛔ {u.rfqLineId} cannot be awarded: {u.reason}</p>)}
                    {r.capacityMoves.map((m, i) => <p key={i} className="text-amber-900">↪ {m.rfqLineId} moved {name(m.from)} → {name(m.to)} (+{inr(m.extraCost, 0)}): {m.reason}</p>)}
                    {r.infeasible.map((x) => <p key={x} className="text-rose-800">⛔ {x}</p>)}
                    {r.discounts.map((d, i) => <p key={i} className="text-slate-700">% {name(d.supplierId)}: {d.note}</p>)}
                    {r.notes.map((n) => <p key={n} className="text-slate-600">ℹ {n}</p>)}
                  </div>
                )}
              </Card>

              <Card className="overflow-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-100 text-left">
                    <tr><th className="px-3 py-2">Line</th><th className="px-3 py-2">Awarded to</th><th className="px-3 py-2 text-right">₹ / unit</th><th className="px-3 py-2 text-right">Qty</th><th className="px-3 py-2 text-right">Value</th><th className="px-3 py-2">Runner-up</th></tr>
                  </thead>
                  <tbody>
                    {r.allocation.map((a) => (
                      <tr key={a.rfqLineId} className="border-t border-slate-100">
                        <td className="px-3 py-1.5"><b>{a.rfqLineId}</b> {a.description}</td>
                        <td className="px-3 py-1.5">{name(a.supplierId)} {a.comparability === "PARTIALLY_COMPARABLE" && <Badge tone="amber" title={a.caveats.join("; ")}>caveat</Badge>} {a.hypothetical && <Badge tone="teal">hypothetical</Badge>}</td>
                        <td className="px-3 py-1.5 text-right tabular">{inr(a.inrPerUnit)}</td>
                        <td className="px-3 py-1.5 text-right tabular">{a.qty.toLocaleString("en-IN")}</td>
                        <td className="px-3 py-1.5 text-right tabular">{inr(a.value, 0)}</td>
                        <td className="px-3 py-1.5 text-slate-600">
                          {a.runnerUp ? `${name(a.runnerUp.supplierId)} ${inr(a.runnerUp.inrPerUnit)}` : "No other eligible quote"}
                          {a.passedOver.map((x) => (
                            <div key={x.supplierId} className="text-xs text-amber-900">
                              Cheaper but not used: {name(x.supplierId)} {inr(x.inrPerUnit)}. {x.reason}.
                            </div>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>

              <Card className="p-4">
                <h2 className="font-semibold">Submit for approval</h2>
                <p className="text-sm text-slate-600">{role === "buyer" ? `You submit as ${actor}.` : "The buyer submits; you approve below."} A Finance approver must approve. If any data changes after submission, the award is marked stale and can&apos;t be approved.</p>
                {r.unawardable.length > 0 && (
                  <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} /> I acknowledge {r.unawardable.length} line(s) are excluded from this award</label>
                )}
                {(() => {
                  const ev = evidenceGate(r.allocation, view!.computed);
                  return (
                    <>
                      {ev.blocked.length > 0 && (
                        <p role="alert" className="mt-2 rounded-md bg-rose-50 p-2 text-sm text-rose-800">{ev.blocked.length} awarded price(s) ({ev.blocked.join(", ")}) have no matching quote in the supplier&apos;s document. Confirm or correct them on the Comparison page before submitting.</p>
                      )}
                      {ev.needsAck.length > 0 && (
                        <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={aiAck} onChange={(e) => setAiAck(e.target.checked)} /> I acknowledge {ev.needsAck.length} awarded price(s) ({ev.needsAck.join(", ")}) are AI-read only (photo or unmatched evidence) and are not confirmed by code or a person</label>
                      )}
                    </>
                  );
                })()}
                <div className="mt-2 flex gap-2">
                  <input aria-label="Note for the approver" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note for the approver (why this scenario)" className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-sm" />
                  <Button kind="primary" disabled={role !== "buyer" || note.trim().length < 3} title={role !== "buyer" ? "Switch to the buyer role to submit" : undefined} onClick={submit}>Submit</Button>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  {role !== "buyer" ? "Only the buyer submits. Switch to \"Priya · Category buyer\" (top right)." : note.trim().length < 3 ? "Write a short note for the approver (at least 3 characters) to enable Submit." : "Submitting checks the gate: approved inputs only, qualified suppliers only, no conditional discounts."}
                </p>
                {gate.length > 0 && (
                  <div role="alert" className="mt-2 rounded-md bg-rose-50 p-2 text-sm text-rose-800">
                    <p className="font-medium">Can&apos;t submit yet:</p>
                    <ul className="list-disc pl-5">{gate.map((g) => <li key={g}>{g}</li>)}</ul>
                  </div>
                )}
              </Card>
            </>
          )}

          {view!.awards.length > 0 && (
            <Card className="p-4">
              <h2 className="font-semibold">Submitted awards</h2>
              <ul className="mt-2 space-y-3">
                {[...view!.awards].reverse().map((a) => {
                  const drift = a.status === "REJECTED" ? null : awardDrift(a, view!.computed);
                  const stale = a.status === "PENDING_APPROVAL" && !!drift;
                  const pending = a.status === "PENDING_APPROVAL";
                  const openBlocking = view!.computed.exceptions.filter((e) => e.severity === "blocking" && a.allocation.some((al) => al.rfqLineId === e.rfqLineId && al.supplierId === e.supplierId)).length;
                  const allBlocking = view!.computed.exceptions.filter((e) => e.severity === "blocking").length;
                  const short = comment[a.id] === undefined || comment[a.id].trim().length < 3;
                  return (
                    <li key={a.id} className="rounded-md border border-slate-200 p-3 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <b className="tabular">{inrBig(a.total)}</b>
                        <Badge tone={a.status === "APPROVED" ? "green" : a.status === "REJECTED" ? "red" : "amber"}>{a.status.replace("_", " ")}</Badge>
                        {stale && <Badge tone="red" title="Data changed after submission">STALE</Badge>}
                        {a.status === "APPROVED" && drift && <Badge tone="red">DATA CHANGED SINCE APPROVAL</Badge>}
                        <span className="text-slate-600">{a.id} · {a.allocation.length} lines · {a.excluded.length} excluded · by {a.submittedBy} · {when(a.submittedAt)}</span>
                      </div>
                      <p className="mt-1 text-slate-700">“{a.note}”</p>
                      {a.status !== "REJECTED" && <EvidenceBlock levels={evidenceLevels(a.allocation, view!.computed)} />}
                      {drift && <p role="status" className="mt-1 rounded-md bg-rose-50 px-2 py-1 text-rose-800">{drift}{a.status === "APPROVED" ? " The approval stays on record, but this number no longer matches the data: the buyer should resubmit before raising a PO." : " It can be rejected, not approved. The buyer re-runs the scenario and resubmits."}</p>}
                      {a.decidedBy && <p className="text-slate-600">{a.status.toLowerCase()} by {a.decidedBy} · {when(a.decidedAt)} · “{a.comment}”</p>}
                      <details className="mt-2" open={pending && role === "approver"}>
                        <summary className="cursor-pointer text-slate-700">What was submitted: {a.allocation.length} lines{a.excluded.length ? `, ${a.excluded.length} excluded` : ""}</summary>
                        {/* Finance sees the open blockers before signing, including ones on lines this award does not cover. */}
                        <p className={openBlocking ? "mt-1 text-xs text-rose-800" : "mt-1 text-xs text-slate-700"}>
                          Open blocking issues right now: {openBlocking} on awarded lines, {allBlocking - openBlocking} elsewhere in the comparison.{" "}
                          <a className="text-blue-700 underline" href="/exceptions?sev=blocking">See them</a>
                        </p>
                        <table className="mt-1 w-full text-xs">
                          <thead className="text-left text-slate-600"><tr><th className="py-1 pr-2">Line</th><th className="pr-2">Supplier</th><th className="pr-2 text-right">₹ / unit</th><th className="text-right">Value</th></tr></thead>
                          <tbody>
                            {a.allocation.map((al) => (
                              <tr key={al.rfqLineId} className="border-t border-slate-100"><td className="py-0.5 pr-2">{al.rfqLineId}</td><td className="pr-2">{name(al.supplierId)}</td><td className="pr-2 text-right tabular">{inr(al.inrPerUnit)}</td><td className="text-right tabular">{inr(al.value, 0)}</td></tr>
                            ))}
                          </tbody>
                        </table>
                        {a.excluded.length > 0 && <ul className="mt-1 text-xs text-rose-800">{a.excluded.map((x) => <li key={x.rfqLineId}>⛔ {x.rfqLineId} excluded: {x.reason}</li>)}</ul>}
                      </details>
                      {pending && role === "approver" && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          <input aria-label="Approval comment" value={comment[a.id] ?? ""} onChange={(e) => setComment({ ...comment, [a.id]: e.target.value })} placeholder="Comment (required)" className="flex-1 rounded-md border border-slate-300 px-2 py-1" />
                          <Button kind="primary" disabled={short || stale} title={stale ? "Stale: data changed after submission" : undefined} onClick={() => decide(a.id, "APPROVED")}>Approve</Button>
                          <Button kind="danger" disabled={short} onClick={() => decide(a.id, "REJECTED")}>Reject</Button>
                        </div>
                      )}
                      {a.status === "PENDING_APPROVAL" && role !== "approver" && <p className="mt-1 text-xs text-slate-600">Switch to &quot;Amit · Finance approver&quot; (top right) to decide.</p>}
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

/** What the award's value rests on. Counts and rupees per level, so finance can see the weak share at a glance. */
function EvidenceBlock({ levels }: { levels: EvidenceLevels }) {
  const pct = (v: number) => (levels.total ? Math.round((v / levels.total) * 100) : 0);
  const rows = [
    { key: "code", icon: "✓", label: "Checked by code: number found in the supplier's document where the AI said", l: levels.code, cls: "text-emerald-900" },
    { key: "person", icon: "●", label: "Confirmed by the buyer (reason in the ledger)", l: levels.person, cls: "text-blue-900" },
    { key: "ai", icon: "⚠", label: "AI reading only: not confirmed by code or a person", l: levels.aiOnly, cls: "text-amber-900" },
  ];
  return (
    <div className="mt-2 rounded-md border border-slate-200 p-2">
      <p className="text-xs font-semibold text-slate-800">What this award&apos;s value rests on</p>
      <table className="mt-1 w-full text-xs">
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className={r.l.lines ? r.cls : "text-slate-500"}>
              <td className="w-5 py-0.5 align-top" aria-hidden="true">{r.icon}</td>
              <td className="pr-2">
                {r.label}
                {r.key === "ai" && r.l.lines > 0 && <span className="block text-amber-900">Lines: {r.l.ids.join(", ")}</span>}
              </td>
              <td className="pr-2 text-right tabular">{r.l.lines} line{r.l.lines === 1 ? "" : "s"}</td>
              <td className="pr-2 text-right tabular">{inr(r.l.value, 0)}</td>
              <td className="text-right tabular">{pct(r.l.value)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1 text-xs text-slate-600">Checked means the number matches the supplier&apos;s document, not that the supplier&apos;s price is right.</p>
    </div>
  );
}

/** "₹2.1 lakh (2.1%) lower" — only shown when both totals cover the same lines. */
function Delta({ a, b }: { a: number; b: number }) {
  if (!b) return null;
  const d = a - b;
  const pct = Math.abs((d / b) * 100).toFixed(1);
  if (Math.abs(d) < 1) return <span className="ml-1 text-slate-700">· same total</span>;
  return (
    <span className={d < 0 ? "ml-1 font-medium text-emerald-800" : "ml-1 font-medium text-rose-800"}>
      · this scenario is {inrBig(Math.abs(d))} ({pct}%) {d < 0 ? "lower" : "higher"}
    </span>
  );
}

export default function Page() {
  return (
    <Ready>
      <Award />
    </Ready>
  );
}
