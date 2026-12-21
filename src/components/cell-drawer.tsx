"use client";

import { useEffect, useRef, useState } from "react";
import type { Cell } from "@/lib/compute";
import { EvidenceViewer } from "./evidence";
import { Badge, Button, compTone } from "./ui";
import { inr, supplierName, useWorkspace, when } from "./workspace";

export function CellDrawer({ cell, onClose }: { cell: Cell; onClose: () => void }) {
  const { view, api, refresh, role } = useWorkspace();
  const ref = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const row = view!.computed.lines.find((r) => r.line.id === cell.rfqLineId)!;
  const line = row.line;
  const alt = row.alternatives[cell.supplierId];

  useEffect(() => {
    ref.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);


  async function send(body: Record<string, unknown>, path = "/api/review") {
    setErr(null);
    try {
      await api(path, body);
      await refresh();
      setMode(null);
      setNote("Saved. The comparison was recalculated and the decision recorded in the ledger.");
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  const base = { supplierId: cell.supplierId, rfqLineId: cell.rfqLineId };
  const myOverrides = view!.overrides.map((o, i) => ({ o, i })).filter(({ o }) => "supplierId" in o && o.supplierId === cell.supplierId && "rfqLineId" in o && o.rfqLineId === cell.rfqLineId);
  const excIds = view!.computed.exceptions.filter((e) => e.supplierId === cell.supplierId && e.rfqLineId === cell.rfqLineId).map((e) => e.id);

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/30" onClick={onClose}>
      <aside
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={`${supplierName(view, cell.supplierId)} · ${line.id}`}
        className="h-full w-full max-w-2xl overflow-y-auto bg-white p-5 shadow-xl outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">{supplierName(view, cell.supplierId)}</p>
            <h2 className="text-lg font-semibold">
              {line.id} · {line.description}
            </h2>
            <p className="text-sm text-slate-600">
              {line.dimsMm} · {line.ply}-ply · {line.qty.toLocaleString("en-IN")} {line.uom}
            </p>
          </div>
          <Button kind="ghost" onClick={onClose}>Close ✕</Button>
        </div>

        <section className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-200 p-3 text-sm">
          <div>
            <p className="text-xs text-slate-500">Quoted (as written)</p>
            <p className="font-medium">{cell.raw ? `${cell.raw.currency ?? ""} ${cell.raw.price ?? "unreadable"} ${cell.raw.basis}` : "Not quoted"}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Comparable price</p>
            <p className="font-semibold tabular">{cell.inrPerUnit !== null ? `${inr(cell.inrPerUnit)} per ${line.uom}` : "—"}</p>
          </div>
          <div className="col-span-2 flex flex-wrap gap-1.5">
            <Badge tone={compTone(cell.comparability)}>{cell.comparability.replace("_", " ").toLowerCase()}</Badge>
            <Badge>{cell.status.replace("_", " ").toLowerCase()}</Badge>
            {cell.confidence && <Badge>AI confidence: {cell.confidence}</Badge>}
            {cell.buyerDecision && <Badge tone="blue">{cell.buyerDecision}</Badge>}
          </div>
          {cell.formula && (
            <div className="col-span-2">
              <p className="text-xs text-slate-500">How the comparable price was calculated (by code)</p>
              <code className="text-xs">{cell.formula}</code>
            </div>
          )}
          {cell.value !== null && (
            <div className="col-span-2 text-xs text-slate-600">
              Line value: {line.qty.toLocaleString("en-IN")} × {inr(cell.inrPerUnit)} = <b>{inr(cell.value, 0)}</b>
            </div>
          )}
        </section>

        {(cell.reasons.length > 0 || cell.caveats.length > 0) && (
          <section className="mt-3 space-y-1 text-sm">
            {cell.reasons.map((r) => (
              <p key={r} className="rounded bg-rose-50 px-2 py-1 text-rose-800">⛔ {r}</p>
            ))}
            {cell.caveats.map((r) => (
              <p key={r} className="rounded bg-amber-50 px-2 py-1 text-amber-900">⚠ {r}</p>
            ))}
          </section>
        )}
        {cell.notes && !cell.caveats.some((c) => c.includes(cell.notes!.slice(0, 40))) && <p className="mt-2 text-xs text-slate-600">AI note: {cell.notes}</p>}
        {cell.formulaCheck && (
          <p className="mt-2 rounded bg-rose-50 px-2 py-1 text-sm text-rose-800">
            Excel check: formula <code>={cell.formulaCheck.formula.replace(/^=/, "")}</code> recomputes to <b>{cell.formulaCheck.computed}</b>, but the file shows <b>{cell.formulaCheck.cached}</b>.
          </p>
        )}

        {/* Actions */}
        <section className="mt-4">
          <h3 className="mb-2 text-sm font-semibold">Decide</h3>
          <div className="flex flex-wrap gap-2">
            {cell.actions.includes("pick_formula_value") && cell.formulaCheck && (
              <>
                <Button small onClick={() => send({ kind: "pick_formula_value", ...base, choice: "computed", reason: "Formula result is the intended price" })}>Use formula result ({cell.formulaCheck.computed})</Button>
                <Button small onClick={() => send({ kind: "pick_formula_value", ...base, choice: "cached", reason: "Shown value is the intended price" })}>Use shown value ({cell.formulaCheck.cached})</Button>
              </>
            )}
            {cell.actions.includes("accept_value") && <Button small onClick={() => send({ kind: "accept_value", ...base, reason: "Checked against source" })}>Accept value</Button>}
            {cell.actions.includes("confirm_historical") && <Button small onClick={() => send({ kind: "confirm_historical", ...base, reason: "Confirmed against last year's contract" })}>Confirm last year&apos;s rate</Button>}
            {cell.actions.includes("correct_value") && <Button small onClick={() => setMode("correct")}>Correct value…</Button>}
            {cell.actions.includes("reject_value") && <Button small onClick={() => setMode("reject")}>Reject…</Button>}
            {cell.actions.includes("set_weight") && <Button small onClick={() => setMode("weight")}>Set box weight…</Button>}
            {cell.actions.includes("approve_fx") && (
              <Button small disabled={role !== "approver"} title={role !== "approver" ? "Switch to the Finance approver role" : undefined} onClick={() => setMode("fx")}>
                Approve USD rate…
              </Button>
            )}
            {(cell.actions.includes("accept_alternative") || alt) && <Button small onClick={() => setMode("alt")}>Accept alternative spec…</Button>}
            {excIds.length > 0 && (
              <Button small kind="primary" onClick={() => send({ supplierId: cell.supplierId, exceptionIds: excIds }, "/api/clarify")}>
                Draft question to supplier
              </Button>
            )}
          </div>
          {mode === "correct" && <CorrectForm onSubmit={(v) => send({ kind: "correct_value", ...base, ...v })} uom={line.uom} />}
          {mode === "reject" && <ReasonForm label="Why reject this value?" onSubmit={(reason) => send({ kind: "reject_value", ...base, reason })} />}
          {mode === "alt" && <ReasonForm label="Who in Quality approved the alternative, and why?" placeholder="e.g. Meera (Quality) approved 5-ply after BCT test" onSubmit={(reason) => send({ kind: "accept_alternative", ...base, reason })} />}
          {mode === "weight" && <WeightForm onSubmit={(w, reason) => send({ kind: "set_weight", rfqLineId: cell.rfqLineId, weightKgPerUnit: w, reason })} />}
          {mode === "fx" && <FxForm onSubmit={(rate, source) => send({ kind: "approve_fx", currency: "USD", inrPerUnit: rate, source })} />}
          {err && <p role="alert" className="mt-2 text-sm text-rose-700">{err}</p>}
          {note && <p role="status" className="mt-2 text-sm text-emerald-700">{note}</p>}
          {myOverrides.length > 0 && (
            <div className="mt-3 text-xs text-slate-600">
              <p className="font-medium">Decisions on this cell</p>
              <ul className="mt-1 space-y-1">
                {myOverrides.map(({ o, i }) => (
                  <li key={i} className="flex items-center gap-2">
                    <span>
                      {o.kind.replace(/_/g, " ")} by {o.by} · {when(o.at)} {"reason" in o && o.reason ? `· “${o.reason}”` : ""}
                    </span>
                    <Button small kind="ghost" onClick={() => send({ kind: "undo", index: i })}>Undo</Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {cell.evidence && (
          <section className="mt-5">
            <h3 className="mb-2 text-sm font-semibold">Source evidence</h3>
            <EvidenceViewer key={cell.evidence.docId} ev={cell.evidence} />
          </section>
        )}

        {alt && (
          <section className="mt-5 rounded-lg border border-violet-200 bg-violet-50 p-3">
            <h3 className="text-sm font-semibold text-violet-900">Alternative offered</h3>
            <p className="text-sm">
              {alt.raw ? `${alt.raw.currency ?? ""} ${alt.raw.price} ${alt.raw.basis}` : ""} → {inr(alt.inrPerUnit)} per {line.uom}
            </p>
            <p className="text-sm text-violet-900">{alt.alternativeNote}</p>
            {alt.evidence && <div className="mt-2"><EvidenceViewer key={alt.evidence.docId} ev={alt.evidence} /></div>}
          </section>
        )}

        {cell.history.length > 1 && (
          <section className="mt-5">
            <h3 className="mb-2 text-sm font-semibold">History across documents</h3>
            <ol className="space-y-1 text-sm">
              {cell.history.map((h, i) => (
                <li key={i} className={h.superseded ? "text-slate-400 line-through" : ""}>
                  {when(h.receivedAt)} · {h.filename} ({h.kind}): {h.currency} {h.price ?? "—"} {h.basis} <code className="text-xs">{h.locator}</code>
                </li>
              ))}
            </ol>
          </section>
        )}
      </aside>
    </div>
  );
}

function ReasonForm({ label, placeholder, onSubmit }: { label: string; placeholder?: string; onSubmit: (r: string) => void }) {
  const [r, setR] = useState("");
  return (
    <form className="mt-3 flex gap-2" onSubmit={(e) => (e.preventDefault(), r.trim().length >= 3 && onSubmit(r.trim()))}>
      <label className="sr-only" htmlFor="reason">{label}</label>
      <input id="reason" autoFocus value={r} onChange={(e) => setR(e.target.value)} placeholder={placeholder ?? label} className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-sm" />
      <Button type="submit" kind="primary" small disabled={r.trim().length < 3}>Save</Button>
    </form>
  );
}

function CorrectForm({ onSubmit, uom }: { onSubmit: (v: Record<string, unknown>) => void; uom: string }) {
  const [price, setPrice] = useState("");
  const [cur, setCur] = useState("INR");
  const [per, setPer] = useState("1");
  const [unit, setUnit] = useState(uom === "sets" ? "sets" : uom === "rolls" ? "rolls" : uom === "sheets" ? "sheets" : "pcs");
  const [bundle, setBundle] = useState("");
  const [reason, setReason] = useState("");
  const ok = parseFloat(price) > 0 && parseFloat(per) > 0 && reason.trim().length >= 3;
  const field = "rounded-md border border-slate-300 px-2 py-1 text-sm";
  return (
    <form
      className="mt-3 grid grid-cols-2 gap-2 rounded-md border border-slate-200 p-3 text-sm sm:grid-cols-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onSubmit({ price: parseFloat(price), currency: cur, basis: { per: parseFloat(per), unit, bundleSize: unit === "bundle" ? parseFloat(bundle) || null : null }, reason: reason.trim() });
      }}
    >
      <label className="flex flex-col">Price<input className={field} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} autoFocus /></label>
      <label className="flex flex-col">Currency<select className={field} value={cur} onChange={(e) => setCur(e.target.value)}><option>INR</option><option>USD</option></select></label>
      <label className="flex flex-col">Per<input className={field} inputMode="decimal" value={per} onChange={(e) => setPer(e.target.value)} /></label>
      <label className="flex flex-col">Unit<select className={field} value={unit} onChange={(e) => setUnit(e.target.value)}>{["pcs", "sets", "rolls", "sheets", "kg", "bundle"].map((u) => <option key={u}>{u}</option>)}</select></label>
      {unit === "bundle" && <label className="flex flex-col">Pieces per bundle<input className={field} value={bundle} onChange={(e) => setBundle(e.target.value)} /></label>}
      <label className="col-span-2 flex flex-col sm:col-span-3">Reason (e.g. supplier confirmed by email)<input className={field} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
      <div className="col-span-2 sm:col-span-3"><Button type="submit" kind="primary" small disabled={!ok}>Save correction</Button></div>
    </form>
  );
}

function WeightForm({ onSubmit }: { onSubmit: (w: number, reason: string) => void }) {
  const [w, setW] = useState("");
  const [r, setR] = useState("");
  return (
    <form className="mt-3 flex flex-wrap gap-2 text-sm" onSubmit={(e) => (e.preventDefault(), parseFloat(w) > 0 && r.trim().length >= 3 && onSubmit(parseFloat(w), r.trim()))}>
      <input aria-label="Weight in kg per unit" value={w} onChange={(e) => setW(e.target.value)} placeholder="kg per unit" className="w-28 rounded-md border border-slate-300 px-2 py-1" />
      <input aria-label="Reason" value={r} onChange={(e) => setR(e.target.value)} placeholder="Source of weight (e.g. weighed sample)" className="flex-1 rounded-md border border-slate-300 px-2 py-1" />
      <Button type="submit" kind="primary" small>Save</Button>
    </form>
  );
}

function FxForm({ onSubmit }: { onSubmit: (rate: number, source: string) => void }) {
  const [rate, setRate] = useState("");
  const [src, setSrc] = useState("");
  return (
    <form className="mt-3 flex flex-wrap gap-2 text-sm" onSubmit={(e) => (e.preventDefault(), parseFloat(rate) > 0 && src.trim().length >= 2 && onSubmit(parseFloat(rate), src.trim()))}>
      <input aria-label="INR per USD" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="₹ per USD" className="w-28 rounded-md border border-slate-300 px-2 py-1" />
      <input aria-label="Rate source and date" value={src} onChange={(e) => setSrc(e.target.value)} placeholder="Source and date (e.g. RBI reference 16-Dec-2026)" className="flex-1 rounded-md border border-slate-300 px-2 py-1" />
      <Button type="submit" kind="primary" small>Approve rate</Button>
    </form>
  );
}
