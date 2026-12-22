"use client";

import { useEffect, useState } from "react";
import { exceptionOwner } from "@/components/my-work";
import type { Cell } from "@/lib/compute";
import type { OutboxMessage } from "@/lib/domain/types";
import { CellDrawer } from "@/components/cell-drawer";
import { Button, Card, Empty, PageIntro, PageTitle, StatusBadge, sevTone, Ready } from "@/components/ui";
import { useWorkspace } from "@/components/workspace";
import { EVIDENCE, MISSING, SEVERITY, label } from "@/lib/copy/labels";
import type { Exception } from "@/lib/compute";

const ACTION_TEXT: Record<string, string> = {
  approve_fx: "Approve a USD rate",
  accept_value: "Check and accept the value",
  correct_value: "Correct the value",
  reject_value: "Reject the value",
  pick_formula_value: "Choose which price is right",
  accept_alternative: "Decide on the alternative",
  confirm_historical: "Confirm the earlier quote",
  draft_question: "Ask the supplier",
};

function impactOf(e: Exception): string {
  if (e.severity === "info") return "Nothing is held out of the totals because of this.";
  if (e.type === "EXTRACTION_FAILED") return "Nothing from this document is in the totals.";
  if (e.type === "MOQ") return "Award scenarios pass over this quote.";
  if (e.severity === "blocking" && e.rfqLineId) return "This line is excluded from totals. It is not counted as zero.";
  if (e.severity === "blocking") return "Blocks the supplier from being compared until resolved.";
  return "Still in the totals, but a person should confirm it.";
}

function requiredAction(e: Exception): string {
  const acts = e.actions.map((a) => ACTION_TEXT[a] ?? a.replace(/_/g, " "));
  if (acts.length) return acts.join(", or ");
  return e.type === "EXTRACTION_FAILED" ? "Retry reading this file from the Inbox" : "Read and note. No action is offered here";
}

/** One compact line of facts under each exception: owner, impact, action, evidence, status. */
function Facts({ e, cell }: { e: Exception; cell?: Cell }) {
  const owner = exceptionOwner(e) === "approver" ? "Finance approver" : "Buyer";
  const ev = cell?.evidence;
  return (
    <dl className="mt-1 grid max-w-[70ch] grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs text-slate-700">
      <dt className="font-medium text-slate-600">Owner</dt><dd>{owner}</dd>
      <dt className="font-medium text-slate-600">Effect</dt><dd>{impactOf(e)}</dd>
      <dt className="font-medium text-slate-600">To do</dt><dd>{requiredAction(e)}</dd>
      {cell && (
        <>
          <dt className="font-medium text-slate-600">Source</dt>
          <dd>
            {cell.sourceFile ?? MISSING.UNREADABLE}
            {ev ? <>, {ev.locator}{" "}<StatusBadge map={EVIDENCE} code={ev.status} tone={ev.status === "not_found" ? "red" : ev.status === "matched" || ev.status === "relocated" ? "green" : "amber"} /></> : null}
          </dd>
        </>
      )}
      <dt className="font-medium text-slate-600">Status</dt><dd>Open. It disappears from this list once resolved.</dd>
    </dl>
  );
}

function Exceptions() {
  const { view, api, refresh, role } = useWorkspace();
  const c = view!.computed;
  const [sev, setSev] = useState<"all" | "blocking" | "review" | "info">("all");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<Cell | null>(null);
  const [drafting, setDrafting] = useState<string | null>(null);
  const [draft, setDraft] = useState<OutboxMessage | null>(null);
  const [tone, setTone] = useState<"polite" | "firm" | "brief">("polite");
  const [err, setErr] = useState<string | null>(null);

  // Owner filter follows the role by default ("Needs me"), so buyer and finance each see their own queue.
  const [owner, setOwner] = useState<"me" | "all">("me");
  useEffect(() => {
    // Links from the "My work" panel carry ?sev=… ; read them once after load.
    const q = new URLSearchParams(window.location.search);
    const s = q.get("sev");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (s === "blocking" || s === "review" || s === "info") setSev(s);
    if (q.get("owner") && q.get("owner") !== role) setOwner("all");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const scoped = c.exceptions.filter((e) => owner === "all" || exceptionOwner(e) === role);
  const list = scoped.filter((e) => sev === "all" || e.severity === sev);
  const counts = { blocking: 0, review: 0, info: 0 } as Record<string, number>;
  scoped.forEach((e) => counts[e.severity]++);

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
          <div className="flex flex-wrap gap-3">
            <div role="group" aria-label="Filter by who acts" className="flex gap-1">
              <Button small kind={owner === "me" ? "primary" : "secondary"} onClick={() => setOwner("me")}>
                Needs {role === "approver" ? "finance" : "the buyer"} ({c.exceptions.filter((e) => exceptionOwner(e) === role).length})
              </Button>
              <Button small kind={owner === "all" ? "primary" : "secondary"} onClick={() => setOwner("all")}>
                Everyone ({c.exceptions.length})
              </Button>
            </div>
            <div role="group" aria-label="Filter by severity" className="flex gap-1">
              {(["all", "blocking", "review", "info"] as const).map((s) => (
                <Button key={s} small kind={sev === s ? "primary" : "secondary"} onClick={() => setSev(s)}>
                  {s === "all" ? `Any severity (${scoped.length})` : `${label(SEVERITY, s).text} (${counts[s]})`}
                </Button>
              ))}
            </div>
          </div>
        }
      />
      <PageIntro
        purpose="Everything the system would not decide on its own, grouped by supplier, with who acts and what to do."
        next={counts.blocking ? `Resolve the ${counts.blocking} item(s) that block the totals, then check the rest.` : "Check the items marked Check this, or ask suppliers about them."}
        nextHref="/compare"
        nextLabel="Back to comparison"
      />
      <ul className="mb-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-700" aria-label="What the severities mean">
        {(["blocking", "review", "info"] as const).map((s) => (
          <li key={s} className="flex items-center gap-1.5">
            <StatusBadge map={SEVERITY} code={s} tone={sevTone(s)} />
            <span>{s === "blocking" ? "Affected lines are left out of the totals until resolved." : s === "review" ? "Counted, but a person should confirm it." : "Good to know. Nothing to resolve."}</span>
          </li>
        ))}
      </ul>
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
                  <Button small kind="ghost" onClick={() => setSel(new Set([...sel, ...items.filter((e) => e.severity !== "info").map((e) => e.id)]))}>Select blocking and review items</Button>
                  <Button small kind="primary" disabled={!picked || drafting !== null} onClick={() => draftFor(s.supplier.id)}>
                    {drafting === s.supplier.id ? "Drafting…" : `Draft clarification email${picked ? ` (${picked})` : ""}`}
                  </Button>
                </div>
              </div>
              <ul>
                {groupByCause(items).map((g) => {
                  if (g.items.length >= 3) {
                    // Same cause on many lines: one row, one decision, lines behind an expander.
                    const ids = g.items.map((e) => e.id);
                    const all = ids.every((id) => sel.has(id));
                    return (
                      <li key={g.cause} className="flex items-start gap-3 border-b border-slate-50 px-4 py-2 last:border-0">
                        <input
                          type="checkbox"
                          aria-label={`Select all ${g.items.length} lines: ${g.cause}`}
                          className="mt-1"
                          checked={all}
                          onChange={(ev) => {
                            const n = new Set(sel);
                            ids.forEach((id) => (ev.target.checked ? n.add(id) : n.delete(id)));
                            setSel(n);
                          }}
                        />
                        <div className="flex-1 text-sm">
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge map={SEVERITY} code={g.items[0].severity} tone={sevTone(g.items[0].severity)} />
                            <span className="max-w-[62ch] font-medium">{g.items.length} lines: {g.cause}</span>
                          </div>
                          {g.hint && <p className="mt-0.5 max-w-[60ch] text-slate-700">{g.hint}</p>}
                          <Facts e={g.items[0]} />
                          <details className="mt-1">
                            <summary className="cursor-pointer text-xs text-blue-700">Show the {g.items.length} lines</summary>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {g.items.map((e) => {
                                const cell = e.rfqLineId ? c.lines.find((r) => r.line.id === e.rfqLineId)?.cells[e.supplierId] : undefined;
                                return cell ? (
                                  <Button key={e.id} small kind="ghost" onClick={() => setOpen(cell)}>
                                    {e.rfqLineId}
                                  </Button>
                                ) : null;
                              })}
                            </div>
                          </details>
                        </div>
                      </li>
                    );
                  }
                  return g.items.map((e) => {
                  const cell = e.rfqLineId ? c.lines.find((r) => r.line.id === e.rfqLineId)?.cells[e.supplierId] : undefined;
                  const title = e.rfqLineId ? causeOf(e.title) : e.title;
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
                          <StatusBadge map={SEVERITY} code={e.severity} tone={sevTone(e.severity)} />
                          {e.rfqLineId && <code className="text-xs" title="Affected RFQ line">Line {e.rfqLineId}</code>}
                          <span className="max-w-[62ch] font-medium">{title}</span>
                        </div>
                        {e.detail && e.detail !== title && !title.includes(e.detail) && <p className="mt-0.5 max-w-[60ch] text-slate-600">{e.detail}</p>}
                        <Facts e={e} cell={cell} />
                      </div>
                      {cell && (
                        <Button small onClick={() => setOpen(cell)}>
                          Open evidence
                        </Button>
                      )}
                    </li>
                  );
                  });
                })}
              </ul>
            </Card>
          );
        })}
      </div>
      {open && <CellDrawer key={open.supplierId + open.rfqLineId + role} cell={c.lines.find((r) => r.line.id === open.rfqLineId)!.cells[open.supplierId]} onClose={() => setOpen(null)} />}
    </div>
  );
}

/** "MetroPack · L13: Quoted in USD; …" → "Quoted in USD; …" */
const causeOf = (title: string) => title.replace(/^.*? · L\d+: /, "");

const HINTS: [RegExp, string][] = [
  [/no buyer-approved FX rate/, "One decision unblocks all of these: the finance approver approves a USD rate (open any line, then Approve USD rate)."],
  [/Read from a photo/, "These prices were read from a photo. Open a line to check it against the image, then accept it or ask the supplier."],
  [/away from where the AI said/, "The price text was found, but in a different part of the document. Open the line and check the highlighted text really belongs to it."],
  [/not found next to the price/, "The minimum order the AI read is not written next to the price. Check the document before it blocks this line."],
];

function groupByCause<T extends { title: string; rfqLineId?: string; severity: string }>(items: T[]) {
  const groups: { cause: string; items: T[]; hint: string | null }[] = [];
  for (const e of items) {
    const cause = e.rfqLineId ? `${e.severity}: ${causeOf(e.title)}` : e.title;
    const g = groups.find((x) => x.cause === cause);
    if (g) g.items.push(e);
    else groups.push({ cause, items: [e], hint: null });
  }
  return groups.map((g) => {
    const text = g.cause.replace(/^(blocking|review|info): /, "");
    return { ...g, cause: text, hint: HINTS.find(([re]) => re.test(text))?.[1] ?? null };
  });
}

export default function Page() {
  return (
    <Ready>
      <Exceptions />
    </Ready>
  );
}
