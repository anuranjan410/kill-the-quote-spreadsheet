"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MyWork } from "@/components/my-work";
import { Badge, Button, Card, PageIntro, PageTitle, StatusBadge, docTone, qualTone, Ready } from "@/components/ui";
import { inrBig, when, useWorkspace } from "@/components/workspace";
import { DOCUMENT, QUALIFICATION, label } from "@/lib/copy/labels";
import { docChecksLine } from "@/lib/extract/summary";

const FORMAT: Record<string, string> = {
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "Excel",
  "application/pdf": "PDF",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "Word",
  "image/jpeg": "Photo",
  "image/png": "Photo",
  "message/rfc822": "Email",
};

function Inbox() {
  const { view, api, refresh } = useWorkspace();
  const [auto, setAuto] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const triggered = useRef(new Set<string>());

  const docs = view!.documents;
  const todo = docs.filter((d) => d.status === "received" || d.status === "failed");
  const working = docs.filter((d) => d.status === "queued" || d.status === "processing").length;
  const done = docs.filter((d) => d.status === "extracted").length;

  async function process(ids: string[], force = false) {
    for (const id of ids) triggered.current.add(id);
    await Promise.all(ids.map((id) => api(`/api/documents/${encodeURIComponent(id)}/process`, { force }).catch((e) => setMsg((e as Error).message))));
    await refresh();
  }

  // Attachments found inside emails appear as new documents; read them too while "Process all" is on.
  useEffect(() => {
    if (!auto) return;
    const next = docs.filter((d) => d.status === "received" && !triggered.current.has(d.id)).map((d) => d.id);
    if (next.length) process(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, docs]);

  async function reset() {
    if (!window.confirm("Reset the demo? This clears all buyer decisions, approvals and the ledger, and puts the original supplier files back in the inbox. Extraction results are cached, so re-processing is quick.")) return;
    triggered.current.clear();
    setAuto(false);
    await api("/api/reset", {});
    await refresh();
  }

  const rfq = view!.rfq;
  return (
    <div>
      <PageTitle
        title={rfq.title}
        sub={
          <>
            {rfq.id} · {rfq.buyerOrg} · {rfq.lines.length} lines · {rfq.questions.length} questions ({rfq.questions.filter((q) => q.mandatory).length} mandatory) · closed {rfq.closesAt} · quantities cover {rfq.deliveryMonths} months
          </>
        }
        right={
          <>
            <span className="text-sm text-slate-600" aria-live="polite">
              {done}/{docs.length} documents read{working ? ` · ${working} reading now…` : ""}
            </span>
            <Button
              kind="primary"
              disabled={!todo.length && !working}
              onClick={() => {
                setAuto(true);
                process(todo.map((d) => d.id));
              }}
            >
              {working ? "Reading…" : todo.length ? `Process all (${todo.length})` : "All processed"}
            </Button>
            <Button kind="ghost" onClick={reset}>Reset demo</Button>
            <span className="text-xs text-slate-600">Reset clears all decisions.</span>
          </>
        }
      />
      <PageIntro
        purpose="The supplier files for this RFQ arrive here. Each supplier card shows what has been read, whether the questionnaire passes, how many price lines can be compared, and whether the supplier is ready for a decision."
        next={done < docs.length ? "Press Process all so Claude reads every file." : "Open the comparison to see prices side by side."}
        nextHref={done < docs.length ? undefined : "/compare"}
        nextLabel="Go to comparison"
      />
      {msg && <p role="alert" className="mb-3 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-800">{msg}</p>}
      {done > 0 && <MyWork />}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {view!.computed.suppliers.map((s) => {
          const unread = !s.documents.some((d) => d.status === "extracted");
          const readCount = s.documents.filter((d) => d.status === "extracted").length;
          const allRead = readCount === s.documents.length;
          const qs = s.qualification.status;
          const blockedLines = s.coverage.blocked;
          const reason = s.documents.length === 0
            ? "No documents received yet"
            : !allRead
            ? `${s.documents.length - readCount} of ${s.documents.length} documents are not read yet`
            : qs === "FAIL" || qs === "NEEDS_REVIEW"
              ? `Questionnaire: ${label(QUALIFICATION, qs).text.toLowerCase()}`
              : blockedLines > 0
                ? `${blockedLines} price ${blockedLines === 1 ? "line cannot" : "lines cannot"} be compared yet`
                : null;
          return (
          <Card key={s.supplier.id} className="flex flex-col p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold">{s.supplier.name}</h2>
                <p className="text-xs text-slate-600">{s.supplier.contactName} · {s.supplier.city}</p>
              </div>
            </div>

            <ul className="mt-3 space-y-1.5">
              {s.documents.map((d) => {
                const doc = docs.find((x) => x.id === d.id);
                const meta = view!.extractionsMeta[d.id];
                return (
                  <li key={d.id} className={d.parentId ? "ml-4" : ""}>
                    <div className="flex items-center gap-2 text-sm">
                      <span className="w-12 shrink-0 text-xs text-slate-600">{d.parentId ? "↳ att." : FORMAT[doc?.mime ?? ""] ?? "File"}</span>
                      <a className="truncate text-blue-700 hover:underline" href={`/api/documents/${encodeURIComponent(d.id)}/file`} target="_blank" rel="noreferrer" title="Open the original file">
                        {d.filename}
                      </a>
                      <StatusBadge map={DOCUMENT} code={d.status} tone={docTone(d.status)} />
                      {(d.status === "failed" || d.status === "extracted") && (
                        <Button small kind="ghost" title={d.status === "failed" ? "Try again" : "Read again (uses the cache unless the file changed)"} onClick={() => process([d.id], true)}>
                          ↻
                        </Button>
                      )}
                    </div>
                    {meta && <p className="ml-14 text-xs text-slate-600">{meta.summary}</p>}
                    {meta?.checks && meta.checks.read + meta.checks.missing > 0 && (
                      <p className="ml-14 text-xs text-slate-700" title="Checked by code = the number was found in the document where the AI said. Photos cannot be checked by code.">
                        {docChecksLine(meta.checks)}
                      </p>
                    )}
                    {d.error && <p className="ml-14 text-xs text-rose-700">{d.error}</p>}
                  </li>
                );
              })}
            </ul>

            <dl className="mt-auto space-y-1 pt-3 text-sm">
              <div className="flex flex-wrap items-center gap-x-2">
                <dt className="w-32 shrink-0 text-xs text-slate-600">Documents</dt>
                <dd>{readCount} of {s.documents.length} read</dd>
              </div>
              <div className="flex flex-wrap items-center gap-x-2">
                <dt className="w-32 shrink-0 text-xs text-slate-600">Questionnaire</dt>
                <dd>{unread ? <span className="text-slate-600">Not read yet</span> : <StatusBadge map={QUALIFICATION} code={qs} tone={qualTone(qs)} />}</dd>
              </div>
              <div className="flex flex-wrap items-center gap-x-2">
                <dt className="w-32 shrink-0 text-xs text-slate-600">Price comparability</dt>
                <dd>
                  {unread
                    ? <span className="text-slate-600">Not read yet</span>
                    : `${s.coverage.comparable} comparable, ${s.coverage.partial} with a caveat, ${blockedLines} cannot compare yet, ${s.coverage.notQuoted} not quoted`}
                </dd>
              </div>
              <div className="flex flex-wrap items-center gap-x-2">
                <dt className="w-32 shrink-0 text-xs font-semibold text-ink">Ready for decision?</dt>
                <dd className="font-medium">{reason ? <span><span aria-hidden="true">✕</span> No. {reason}</span> : <span><span aria-hidden="true">✓</span> Yes</span>}</dd>
              </div>
            </dl>
            {unread ? (
              <p className="pt-3 text-sm text-slate-600">Documents not read yet. Press <b>Process all</b> to have Claude read them; prices and the questionnaire appear here.</p>
            ) : (
            <div className="pt-3">
              <p className="text-sm">
                <span className="font-semibold tabular">{s.linesIncluded ? inrBig(s.comparableValue) : "Not available"}</span>{" "}
                <span className="text-slate-600">{s.linesIncluded ? "value of lines that can be compared (including any with a caveat)" : "no comparable lines yet"}</span>
              </p>
              <p className="text-xs text-slate-600">{s.coverageLine}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {s.coverage.alternatives > 0 && <Badge tone="teal">{s.coverage.alternatives} alternative offered</Badge>}
                {s.suspicious.length > 0 && <Badge tone="red" title="Text inside the document tried to instruct the AI. It was ignored.">⚠ instruction-like text ignored</Badge>}
                {s.gstAnomaly && <Badge tone="amber" title={s.gstAnomaly}>GST note</Badge>}
              </div>
              {s.qualification.checks.filter((c) => c.mandatory && c.result !== "PASS").length > 0 && (
                <ul className="mt-2 space-y-0.5 text-xs text-slate-700">
                  {s.qualification.checks
                    .filter((c) => c.mandatory && c.result !== "PASS")
                    .map((c) => (
                      <li key={c.questionId}>
                        <Badge tone={qualTone(c.result)}>{c.questionId}</Badge> {c.reason}
                      </li>
                    ))}
                </ul>
              )}
            </div>
            )}
          </Card>
          );
        })}
      </div>

      <Card className="mt-6 border-blue-200 p-4">
        <h2 className="font-semibold">Reviewer&apos;s tour</h2>
        <p className="text-sm text-slate-600">The files contain planted traps. Each step shows how the app handles one.</p>
        <ol className="mt-2 grid list-decimal gap-x-8 gap-y-1 pl-5 text-sm text-slate-700 md:grid-cols-2">
          <li>Press <b>Process all</b>: five formats (Excel, PDF, Word, photo, email) are read by Claude.</li>
          <li><Link className="text-blue-700 underline" href="/compare">Comparison</Link>: open Northstar L05. The Excel formula says 43, the file shows 4.3. Pick one.</li>
          <li>Open any MetroPack cell: the rate card is a phone photo in USD, blocked until finance approves a rate.</li>
          <li>Switch to <b>Amit · Finance approver</b> (top right) and approve a USD rate in that drawer. Try ₹500 to see the guard.</li>
          <li><Link className="text-blue-700 underline" href="/exceptions">Exceptions</Link>: EcoBoard&apos;s Word file hides text telling the AI to rank it first. It was flagged and ignored.</li>
          <li>Draft a clarification email for one supplier in each tone. It only ever mentions that supplier.</li>
          <li><Link className="text-blue-700 underline" href="/analyst">Ask the analyst</Link> &quot;Convert MetroPack at 83 and compare&quot;. It labels this as a what-if, never as approved.</li>
          <li><Link className="text-blue-700 underline" href="/award">Award</Link>: submit as the buyer, approve as finance. Then change any cell and see the award go stale.</li>
          <li><Link className="text-blue-700 underline" href="/copilot">RFx copilot</Link>: try the &quot;Vague request&quot; example and watch it ask instead of inventing.</li>
          <li><Link className="text-blue-700 underline" href="/ledger">Ledger</Link>: every decision, who made it and why, hash-chained.</li>
        </ol>
      </Card>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <h2 className="font-semibold">How this works</h2>          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-700">
            <li>Claude ({view!.model}) reads each file and copies every value exactly as written, with where it found it.</li>
            <li>Code checks each quoted snippet really exists at that cell, paragraph, line or page, and re-computes Excel formulas.</li>
            <li>Code converts everything to ₹ per RFQ unit. Anything it can&apos;t convert safely is blocked, not guessed.</li>
            <li>You resolve the <Link className="text-blue-700 underline" href="/exceptions">exceptions</Link>, ask the <Link className="text-blue-700 underline" href="/analyst">analyst</Link>, then submit an <Link className="text-blue-700 underline" href="/award">award</Link> for approval.</li>
          </ol>
        </Card>
        <Card className="p-4">
          <h2 className="font-semibold">Outbox <span className="text-sm font-normal text-slate-600">(stub: nothing is sent)</span></h2>
          {view!.outbox.length === 0 ? (
            <p className="mt-2 text-sm text-slate-600">No messages yet. Clarification drafts and RFx releases land here.</p>
          ) : (
            <ul className="mt-2 max-h-64 space-y-2 overflow-auto text-sm">
              {[...view!.outbox].reverse().map((m) => (
                <li key={m.id} className="rounded-md border border-slate-200 p-2">
                  <details>
                    <summary className="cursor-pointer">
                      <Badge tone={m.kind === "clarification" ? "amber" : "blue"}>{m.kind === "clarification" ? "clarification" : "RFx"}</Badge> <b>{m.subject}</b> → {m.to} <span className="text-xs text-slate-600">{when(m.createdAt)}</span>
                    </summary>
                    <pre className="mt-2 whitespace-pre-wrap font-sans text-xs text-slate-700">{m.body}</pre>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <Ready>
      <Inbox />
    </Ready>
  );
}
