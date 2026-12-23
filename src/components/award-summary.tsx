"use client";

import { awardDrift } from "@/lib/award/drift";
import type { ScenarioResult } from "@/lib/award/scenarios";
import type { Computed } from "@/lib/compute";
import type { AwardRecord } from "@/lib/domain/types";
import { label, QUALIFICATION } from "@/lib/copy/labels";
import { Badge, Card, type Tone } from "@/components/ui";
import { inrBig } from "@/components/workspace";

/** Where the latest award stands, in plain words, and who has to act next. */
function approvalState(awards: AwardRecord[], computed: Computed): { tone: Tone; icon: string; text: string; owner: string } {
  const a = awards[awards.length - 1];
  if (!a) return { tone: "grey", icon: "○", text: "Draft. Nothing submitted yet.", owner: "Next action: the buyer submits a scenario with a note." };
  const drift = a.status === "REJECTED" ? null : awardDrift(a, computed);
  if (a.status === "PENDING_APPROVAL" && drift) return { tone: "red", icon: "✕", text: "Stale. Data changed after submission, so it cannot be approved.", owner: "Next action: the buyer re-runs the scenario and resubmits." };
  if (a.status === "PENDING_APPROVAL") return { tone: "amber", icon: "!", text: "Waiting for finance approval.", owner: "Next action: the Finance approver approves or rejects." };
  if (a.status === "APPROVED" && drift) return { tone: "red", icon: "✕", text: `Approved by ${a.decidedBy ?? "finance"}, but the data has changed since.`, owner: "Next action: the buyer resubmits before any purchase order is raised." };
  if (a.status === "APPROVED") return { tone: "green", icon: "✓", text: `Approved by ${a.decidedBy ?? "finance"}.`, owner: "Next action: the buyer can proceed to a purchase order, which this prototype does not model." };
  return { tone: "red", icon: "✕", text: `Rejected by ${a.decidedBy ?? "finance"}.`, owner: "Next action: the buyer changes the scenario and resubmits." };
}

export function AwardSummary({ r, computed, awards, name }: { r: ScenarioResult; computed: Computed; awards: AwardRecord[]; name: (id: string) => string }) {
  const st = approvalState(awards, computed);
  const blocking = computed.exceptions.filter((e) => e.severity === "blocking");
  const onAwarded = blocking.filter((e) => r.allocation.some((al) => al.rfqLineId === e.rfqLineId && al.supplierId === e.supplierId)).length;
  const best = r.baselines.bestSingleSupplier;
  const sameLines = !!best && best.linesCovered === r.allocation.length;
  const diff = best && sameLines ? r.total - best.total : null;

  // Plain reasons a supplier cannot be compared fairly, only from data the app already computes.
  const fxWaiting: Record<string, number> = {};
  for (const row of computed.lines) {
    for (const c of Object.values(row.cells)) if (c.comparability === "BLOCKED" && c.actions.includes("approve_fx")) fxWaiting[c.supplierId] = (fxWaiting[c.supplierId] ?? 0) + 1;
  }
  const reasons = computed.suppliers.flatMap((s) => {
    const out: string[] = [];
    if (s.qualification.status !== "PASS") out.push(`${label(QUALIFICATION, s.qualification.status).text} (questionnaire)`);
    if (fxWaiting[s.supplier.id]) out.push(`${fxWaiting[s.supplier.id]} USD price${fxWaiting[s.supplier.id] === 1 ? "" : "s"} waiting for finance to approve the exchange rate`);
    const other = s.coverage.blocked - (fxWaiting[s.supplier.id] ?? 0);
    if (other > 0) out.push(`${other} line${other === 1 ? "" : "s"} cannot be compared yet`);
    if (s.coverage.notQuoted > 0) out.push(`${s.coverage.notQuoted} line${s.coverage.notQuoted === 1 ? "" : "s"} not quoted (not the same as free)`);
    return out.length ? [{ id: s.supplier.id, name: s.supplier.name, out }] : [];
  });

  const row = "grid gap-x-3 gap-y-0.5 sm:grid-cols-[170px_1fr]";
  return (
    <Card className="p-4">
      <h2 className="font-semibold text-ink">Decision summary</h2>
      <div className="mt-2 space-y-2 text-sm">
        <div className={row}>
          <p className="font-medium text-slate-800">This scenario</p>
          <p className="text-slate-700">
            {r.supplierTotals.length ? r.supplierTotals.map((s) => name(s.supplierId)).join(", ") : "No supplier can be awarded"}
            {r.supplierTotals.length > 0 && <> · <b className="tabular">{inrBig(r.total)}</b> for {r.allocation.length} line{r.allocation.length === 1 ? "" : "s"}</>}
            {r.hypothetical && " · what-if only, cannot be submitted"}
            {r.unawardable.length > 0 && ` · ${r.unawardable.length} line${r.unawardable.length === 1 ? "" : "s"} left out`}
          </p>
        </div>
        <div className={row}>
          <p className="font-medium text-slate-800">Best single supplier (most lines covered, then cheapest)</p>
          <p className="text-slate-700">
            {best ? (
              <>
                {name(best.supplierId)} · <span className="tabular">{inrBig(best.total)}</span> for {best.linesCovered} line{best.linesCovered === 1 ? "" : "s"}.{" "}
                {diff === null ? "It covers a different set of lines, so the two totals are not directly comparable." : Math.abs(diff) < 1 ? "Same total as this scenario." : `This scenario's total is ${inrBig(Math.abs(diff))} ${diff < 0 ? "lower" : "higher"}. That is a price difference, not a saving.`}
              </>
            ) : "No eligible supplier."}
          </p>
        </div>
        <div className={row}>
          <p className="font-medium text-slate-800">Cannot be compared fairly</p>
          <div className="text-slate-700">
            {reasons.length === 0 ? <p>No supplier has a gap right now.</p> : (
              <ul className="space-y-0.5">
                {reasons.map((x) => <li key={x.id}><span aria-hidden="true">! </span><b className="font-medium">{x.name}:</b> {x.out.join("; ")}.</li>)}
              </ul>
            )}
          </div>
        </div>
        <div className={row}>
          <p className="font-medium text-slate-800">Open blocking items</p>
          <p className="text-slate-700">
            {blocking.length === 0 ? "None." : <>{blocking.length} in total, {onAwarded} on lines in this scenario. <a className="text-blue-700 underline" href="/exceptions?sev=blocking">See them</a></>}
          </p>
        </div>
        <div className={row}>
          <p className="font-medium text-slate-800">Approval status</p>
          <p className="text-slate-700">
            <Badge tone={st.tone}><span aria-hidden="true">{st.icon}</span>{st.text}</Badge> {st.owner}
          </p>
        </div>
      </div>
      <div className="mt-3 rounded-md bg-slate-50 p-2 text-xs text-slate-700">
        <p className="font-semibold text-slate-800">What this number is and is not</p>
        <p className="mt-0.5">The total is quantity times quoted unit price, in rupees, for the lines that can be compared. Freight, duty, non-recoverable tax and your current spend are not included, so this is not a savings figure.</p>
      </div>
    </Card>
  );
}
