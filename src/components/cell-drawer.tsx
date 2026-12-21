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

  // Return focus to whatever opened the drawer (the grid cell) when it closes.
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      // The grid re-renders after a decision; focus the same element if it is still in the page.
      requestAnimationFrame(() => opener?.isConnected && opener.focus());
    };
  }, []);

  useEffect(() => {
    // Move focus into the dialog after the click/keypress that opened it has finished.
    const raf = requestAnimationFrame(() => ref.current?.focus());
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", esc);
    };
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
  const open = (m: string | null) => {
    setMode(m);
    setNote(null);
    setErr(null);
  };
  const base = { supplierId: cell.supplierId, rfqLineId: cell.rfqLineId };
  // Decisions on this cell, plus box-weight decisions on this line (they change every per-kg price on it).
  const myOverrides = view!.overrides
    .map((o, i) => ({ o, i }))
    .filter(({ o }) => ("supplierId" in o && o.supplierId === cell.supplierId && "rfqLineId" in o && o.rfqLineId === cell.rfqLineId) || (o.kind === "set_weight" && o.rfqLineId === cell.rfqLineId));
  const notReadYet = !cell.raw && /still being processed/.test(cell.reasons[0] ?? "");
  const canEditValues = role === "buyer";
  // What the supplier actually wrote, even after a buyer correction replaced the number used.
  const original = cell.history.filter((h) => !h.superseded).at(-1) ?? null;
  const corrected = cell.buyerDecision?.startsWith("Corrected");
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
            <p className="text-xs uppercase tracking-wide text-slate-600">{supplierName(view, cell.supplierId)}</p>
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
            <p className="text-xs text-slate-600">Quoted (as written)</p>
            <p className="font-medium">
              {notReadYet
                ? "Not read yet"
                : corrected && original
                  ? `${original.currency ?? ""} ${original.price ?? "unreadable"} ${original.basis}`
                  : cell.raw
                    ? `${cell.raw.currency ?? ""} ${cell.raw.price ?? "unreadable"} ${cell.raw.basis}`
                    : "Not quoted"}
            </p>
            {corrected && cell.raw && <p className="text-xs text-blue-800">Buyer correction used: {cell.raw.currency} {cell.raw.price} {cell.raw.basis}</p>}
          </div>
          <div>
            <p className="text-xs text-slate-600">Comparable price</p>
            <p className="font-semibold tabular">{cell.inrPerUnit !== null ? `${inr(cell.inrPerUnit)} per ${line.uom}` : "—"}</p>
          </div>
          <div className="col-span-2 flex flex-wrap gap-1.5">
            <Badge tone={compTone(cell.comparability)}>{cell.comparability.replace("_", " ").toLowerCase()}</Badge>
            <Badge>{cell.status.replace("_", " ").toLowerCase()}</Badge>
            {cell.buyerDecision && <Badge tone="blue">{cell.buyerDecision}</Badge>}
          </div>
          {cell.formula && (
            <div className="col-span-2">
              <p className="text-xs text-slate-600">How the comparable price was calculated (by code)</p>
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

        {cell.evidence && (
          <section className="mt-5">
            <h3 className="mb-2 text-sm font-semibold">Source evidence</h3>
            <EvidenceViewer key={cell.evidence.docId} ev={cell.evidence} />
          </section>
        )}

        {/* Actions: after the evidence, so the buyer sees the source before deciding. */}
        <section className="mt-4">
          <h3 className="mb-2 text-sm font-semibold">Decide</h3>
          {notReadYet ? (
            <p className="text-sm text-slate-700">This supplier&apos;s documents have not been read yet. Go to the Inbox and press Process all.</p>
          ) : (
          <>
          {!canEditValues && <p className="mb-2 text-xs text-slate-700">You are acting as the finance approver. Only the buyer changes or confirms supplier values; you approve the USD rate and awards.</p>}
          <div className="flex flex-wrap gap-2">
            {canEditValues && cell.actions.includes("pick_formula_value") && cell.formulaCheck && (
              <>
                <Button small onClick={() => send({ kind: "pick_formula_value", ...base, choice: "computed", reason: "Formula result is the intended price" })}>Use formula result ({cell.formulaCheck.computed})</Button>
                <Button small onClick={() => send({ kind: "pick_formula_value", ...base, choice: "cached", reason: "Shown value is the intended price" })}>Use shown value ({cell.formulaCheck.cached})</Button>
              </>
            )}
            {canEditValues && cell.actions.includes("accept_value") && <Button small onClick={() => open("accept")}>Accept value…</Button>}
            {canEditValues && cell.actions.includes("confirm_historical") && <Button small onClick={() => send({ kind: "confirm_historical", ...base, reason: "Confirmed against last year's contract" })}>Confirm last year&apos;s rate</Button>}
            {canEditValues && cell.actions.includes("correct_value") && <Button small onClick={() => open("correct")}>Correct value…</Button>}
            {canEditValues && cell.actions.includes("reject_value") && <Button small onClick={() => open("reject")}>Reject…</Button>}
            {canEditValues && cell.actions.includes("set_weight") && <Button small onClick={() => open("weight")}>Set box weight…</Button>}
            {cell.actions.includes("approve_fx") && (
              <Button small disabled={role !== "approver"} onClick={() => open("fx")}>
                Approve USD rate…
              </Button>
            )}
            {(cell.actions.includes("accept_alternative") || alt) && <Button small onClick={() => open("alt")}>Accept alternative spec…</Button>}
            {canEditValues && excIds.length > 0 && (
              <Button small kind="primary" onClick={() => send({ supplierId: cell.supplierId, exceptionIds: excIds }, "/api/clarify")}>
                Draft question to supplier
              </Button>
            )}
          </div>
          {cell.actions.includes("approve_fx") && role !== "approver" && <p className="mt-1 text-xs text-slate-700">Approving a USD rate is a finance decision: switch &ldquo;Acting as&rdquo; to the finance approver.</p>}
          </>
          )}
          {mode === "accept" && <ReasonForm label="What did you check? (for example: matches the source; confirmed by phone)" onSubmit={(reason) => send({ kind: "accept_value", ...base, reason })} />}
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

        {alt && (
          <section className="mt-5 rounded-lg border border-teal-200 bg-teal-50 p-3">
            <h3 className="text-sm font-semibold text-teal-900">Alternative offered</h3>
            <p className="text-sm">
              {alt.raw ? `${alt.raw.currency ?? ""} ${alt.raw.price} ${alt.raw.basis}` : ""} → {inr(alt.inrPerUnit)} per {line.uom}
            </p>
            <p className="text-sm text-teal-900">{alt.alternativeNote}</p>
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

const num = (s: string) => (/^\s*\d+(\.\d+)?\s*$/.test(s) ? parseFloat(s) : NaN);

function Problems({ list, show }: { list: string[]; show: boolean }) {
  if (!show || !list.length) return null;
  return (
    <div role="alert" className="col-span-full mt-1 text-xs text-rose-700">
      <ul className="list-disc pl-5">{list.map((p) => <li key={p}>{p}</li>)}</ul>
    </div>
  );
}

function ReasonForm({ label, placeholder, onSubmit }: { label: string; placeholder?: string; onSubmit: (r: string) => void }) {
  const [r, setR] = useState("");
  const [tried, setTried] = useState(false);
  const problems = r.trim().length < 3 ? ["Give a reason of at least 3 characters; it is saved in the audit ledger."] : [];
  return (
    <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); setTried(true); if (!problems.length) onSubmit(r.trim()); }}>
      <label className="sr-only" htmlFor="reason">{label}</label>
      <input id="reason" autoFocus value={r} onChange={(e) => setR(e.target.value)} placeholder={placeholder ?? label} maxLength={300} className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-sm" />
      <Button type="submit" kind="primary" small>Save</Button>
      <Problems list={problems} show={tried} />
    </form>
  );
}

function CorrectForm({ onSubmit, uom }: { onSubmit: (v: Record<string, unknown>) => void; uom: string }) {
  const [price, setPrice] = useState("");
  const [cur, setCur] = useState("INR");
  const [per, setPer] = useState("1");
  const [unit, setUnit] = useState(uom);
  const [bundle, setBundle] = useState("");
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const p = num(price), pr = num(per), b = num(bundle);
  const problems = [
    !(p > 0) && "Price: enter a number above 0, like 43.50 (no currency sign or commas).",
    p > 100000 && "Price looks too high for one unit; check the basis (per 100? per bundle?).",
    !(pr >= 1 && Number.isInteger(pr)) && "Per: a whole number such as 1 or 100.",
    unit === "bundle" && !(b >= 2 && Number.isInteger(b)) && "Pieces per bundle: a whole number of at least 2.",
    unit === "kg" && "Per-kg prices are converted with the box weight; set the weight if the RFQ has none.",
    reason.trim().length < 3 && "Reason: at least 3 characters (for example: supplier confirmed by email on 18 Dec).",
  ].filter((x): x is string => typeof x === "string");
  const blocking = problems.filter((x) => !x.startsWith("Per-kg"));
  const field = "rounded-md border border-slate-300 px-2 py-1 text-sm";
  return (
    <form
      className="mt-3 grid grid-cols-2 gap-2 rounded-md border border-slate-200 p-3 text-sm sm:grid-cols-3"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (!blocking.length) onSubmit({ price: p, currency: cur, basis: { per: pr, unit, bundleSize: unit === "bundle" ? b : null }, reason: reason.trim() });
      }}
    >
      <label className="flex flex-col">Price<input className={field} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} autoFocus /></label>
      <label className="flex flex-col">Currency<select className={field} value={cur} onChange={(e) => setCur(e.target.value)}><option>INR</option><option>USD</option></select></label>
      <label className="flex flex-col">Per<input className={field} inputMode="numeric" value={per} onChange={(e) => setPer(e.target.value)} /></label>
      <label className="flex flex-col">Unit<select className={field} value={unit} onChange={(e) => setUnit(e.target.value)}>{[uom, "kg", "bundle"].map((u) => <option key={u}>{u}</option>)}</select></label>
      {unit === "bundle" && <label className="flex flex-col">Pieces per bundle<input className={field} inputMode="numeric" value={bundle} onChange={(e) => setBundle(e.target.value)} /></label>}
      <label className="col-span-2 flex flex-col sm:col-span-3">Reason (e.g. supplier confirmed by email)<input className={field} value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} /></label>
      <div className="col-span-2 sm:col-span-3"><Button type="submit" kind="primary" small>Save correction</Button></div>
      <Problems list={problems} show={tried} />
    </form>
  );
}

function WeightForm({ onSubmit }: { onSubmit: (w: number, reason: string) => void }) {
  const [w, setW] = useState("");
  const [r, setR] = useState("");
  const [tried, setTried] = useState(false);
  const kg = num(w);
  const problems = [
    !(kg > 0) && "Weight: a number of kilograms above 0, like 0.85.",
    kg > 50 && "Weight above 50 kg per box is unlikely for corrugated packaging; check the unit (grams?).",
    r.trim().length < 3 && "Say where the weight comes from (weighed sample, supplier spec sheet…).",
  ].filter((x): x is string => typeof x === "string");
  return (
    <form className="mt-3 flex flex-wrap gap-2 text-sm" onSubmit={(e) => { e.preventDefault(); setTried(true); if (!problems.length) onSubmit(kg, r.trim()); }}>
      <input aria-label="Weight in kg per unit" inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} placeholder="kg per unit" className="w-28 rounded-md border border-slate-300 px-2 py-1" />
      <input aria-label="Reason" value={r} maxLength={300} onChange={(e) => setR(e.target.value)} placeholder="Source of weight (e.g. weighed sample)" className="flex-1 rounded-md border border-slate-300 px-2 py-1" />
      <Button type="submit" kind="primary" small>Save</Button>
      <Problems list={problems} show={tried} />
    </form>
  );
}

function FxForm({ onSubmit }: { onSubmit: (rate: number, source: string) => void }) {
  const [rate, setRate] = useState("");
  const [src, setSrc] = useState("");
  const [tried, setTried] = useState(false);
  const r = num(rate);
  const problems = [
    !(r > 0) && "Rate: rupees per US dollar, like 84.60.",
    r > 0 && (r < 50 || r > 150) && `₹${r} per USD is outside the plausible range (₹50–150). Rates in late 2026 are around ₹84–90.`,
    src.trim().length < 5 && "Source: where the rate comes from and its date (for example RBI reference rate, 16 Dec 2026).",
  ].filter((x): x is string => typeof x === "string");
  return (
    <form className="mt-3 flex flex-wrap gap-2 text-sm" onSubmit={(e) => { e.preventDefault(); setTried(true); if (!problems.length) onSubmit(r, src.trim()); }}>
      <input aria-label="INR per USD" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="₹ per USD" className="w-28 rounded-md border border-slate-300 px-2 py-1" />
      <input aria-label="Rate source and date" value={src} maxLength={200} onChange={(e) => setSrc(e.target.value)} placeholder="Source and date (e.g. RBI reference 16-Dec-2026)" className="flex-1 rounded-md border border-slate-300 px-2 py-1" />
      <Button type="submit" kind="primary" small>Approve rate</Button>
      <Problems list={problems} show={tried} />
    </form>
  );
}