"use client";

import { useState } from "react";
import type { Cell } from "@/lib/compute";
import type { OutboxMessage } from "@/lib/domain/types";
import { CellDrawer } from "@/components/cell-drawer";
import { Badge, Button, Card, Empty, PageTitle, sevTone, Ready } from "@/components/ui";
import { useWorkspace } from "@/components/workspace";

function Exceptions() {
  const { view, api, refresh } = useWorkspace();
  const c = view!.computed;
  const [sev, setSev] = useState<"all" | "blocking" | "review" | "info">("all");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<Cell | null>(null);
  const [drafting, setDrafting] = useState<string | null>(null);
  const [draft, setDraft] = useState<OutboxMessage | null>(null);
  const [tone, setTone] = useState<"polite" | "firm" | "brief">("polite");
  const [err, setErr] = useState<string | null>(null);

  const list = c.exceptions.filter((e) => sev === "all" || e.severity === sev);
  const counts = { blocking: 0, review: 0, info: 0 } as Record<string, number>;
  c.exceptions.forEach((e) => counts[e.severity]++);

  async function draftFor(supplierId: string) {
    const ids = c.exceptions.filter((e) => e.supplierId === supplierId && sel.has(e.id)).map((e) => e.id);
    if (!ids.length) return;
    setDrafting(supplierId);
    setErr(null);
    try {
      const r = await api<{ message: OutboxMessage }>("/api/clarify", { supplierId, exceptionIds: ids, tone });
      setDraft(r.message);
      setSel(new Set([...sel].filter((x) => !ids.includes(x))));
      await refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setDrafting(null);
    }
  }

  return (
    <div>
      <PageTitle
        title="Exceptions"
        sub="Everything the system would not decide on its own. Blocking items are excluded from totals until someone resolves them; tick items to draft one clarification email per supplier."
        right={
          <div role="group" aria-label="Filter by severity" className="flex gap-1">
            {(["all", "blocking", "review", "info"] as const).map((s) => (
              <Button key={s} small kind={sev === s ? "primary" : "secondary"} onClick={() => setSev(s)}>
                {s === "all" ? `All (${c.exceptions.length})` : `${s} (${counts[s]})`}
              </Button>
            ))}
          </div>
        }
      />
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <label htmlFor="tone" className="text-slate-700">Clarification email tone</label>
        <select id="tone" value={tone} onChange={(e) => setTone(e.target.value as typeof tone)} className="rounded-md border border-slate-300 bg-white px-2 py-1">
          <option value="polite">Polite (default)</option>
          <option value="firm">Firm, with a reply-by date</option>
          <option value="brief">Brief, questions only</option>
        </select>
        <span className="text-slate-600">Tick items under a supplier, then draft. One email per supplier; it only ever contains that supplier&apos;s own data.</span>
      </div>
      {err && <p role="alert" className="mb-3 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-800">{err}</p>}
      {draft && (
        <Card className="mb-4 border-blue-200 p-4">
          <div className="flex items-start justify-between">
            <h2 className="font-semibold">Draft saved to the outbox (not sent)</h2>
            <Button small kind="ghost" onClick={() => setDraft(null)}>Close</Button>
          </div>
          <p className="text-sm text-slate-600">To: {draft.to}</p>
          <p className="mt-1 text-sm font-medium">{draft.subject}</p>
          <pre className="mt-2 whitespace-pre-wrap rounded bg-slate-50 p-3 font-sans text-sm">{draft.body}</pre>
        </Card>
      )}
      {list.length === 0 && <Empty>No exceptions in this view.</Empty>}
      <div className="space-y-4">
        {c.suppliers.map((s) => {
          const items = list.filter((e) => e.supplierId === s.supplier.id);
          if (!items.length) return null;
          const picked = items.filter((e) => sel.has(e.id)).length;
          return (
            <Card key={s.supplier.id}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2">
                <h2 className="font-semibold">{s.supplier.name} <span className="text-sm font-normal text-slate-600">· {items.length} item(s)</span></h2>
                <div className="flex gap-2">
                  <Button small kind="ghost" onClick={() => setSel(new Set([...sel, ...items.filter((e) => e.severity !== "info").map((e) => e.id)]))}>Select open items</Button>
                  <Button small kind="primary" disabled={!picked || drafting !== null} onClick={() => draftFor(s.supplier.id)}>
                    {drafting === s.supplier.id ? "Drafting…" : `Draft clarification email${picked ? ` (${picked})` : ""}`}
                  </Button>
                </div>
              </div>
              <ul>
                {items.map((e) => {
                  const cell = e.rfqLineId ? c.lines.find((r) => r.line.id === e.rfqLineId)?.cells[e.supplierId] : undefined;
                  return (
                    <li key={e.id} className="flex items-start gap-3 border-b border-slate-50 px-4 py-2 last:border-0">
                      <input
                        type="checkbox"
                        aria-label={`Select ${e.title}`}
                        className="mt-1"
                        checked={sel.has(e.id)}
                        onChange={(ev) => {
                          const n = new Set(sel);
                          if (ev.target.checked) n.add(e.id);
                          else n.delete(e.id);
                          setSel(n);
                        }}
                      />
                      <div className="flex-1 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={sevTone(e.severity)}>{e.severity}</Badge>
                          {e.rfqLineId && <code className="text-xs">{e.rfqLineId}</code>}
                          <span className="max-w-[62ch] font-medium">{e.title}</span>
                        </div>
                        {e.detail && <p className="mt-0.5 max-w-[60ch] text-slate-600">{e.detail}</p>}
                      </div>
                      {cell && (
                        <Button small onClick={() => setOpen(cell)}>
                          Open evidence
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Card>
          );
        })}
      </div>
      {open && <CellDrawer key={open.supplierId + open.rfqLineId} cell={c.lines.find((r) => r.line.id === open.rfqLineId)!.cells[open.supplierId]} onClose={() => setOpen(null)} />}
    </div>
  );
}

export default function Page() {
  return (
    <Ready>
      <Exceptions />
    </Ready>
  );
}
