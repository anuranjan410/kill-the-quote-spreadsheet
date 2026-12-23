"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, PageIntro, PageTitle, Ready } from "@/components/ui";
import { useWorkspace, when } from "@/components/workspace";

interface Ev {
  seq: number;
  at: string;
  actor: string;
  role: string;
  type: string;
  subject: string;
  before?: unknown;
  after?: unknown;
  reason?: string;
  hash: string;
  prevHash: string;
}

/** Inferred only from the recorded role and actor name. Anything unclear is called a recorded action. */
function origin(e: Ev): { icon: string; text: string; tone: "grey" | "blue" | "teal" } {
  if (e.role === "system") {
    if (/^AI\b/i.test(e.actor)) return { icon: "✦", text: "By the AI", tone: "teal" };
    return { icon: "⚙", text: "By code", tone: "grey" };
  }
  if (/_drafted$/.test(e.type)) return { icon: "•", text: "Recorded action", tone: "grey" };
  if (e.role && e.actor) return { icon: "☺", text: "By a person", tone: "blue" };
  return { icon: "•", text: "Recorded action", tone: "grey" };
}

function Ledger() {
  const { view } = useWorkspace();
  const [data, setData] = useState<{ events: Ev[]; brokenAt: number | null } | null>(null);
  const [filter, setFilter] = useState("");
  const load = () => fetch("/api/ledger", { cache: "no-store" }).then((r) => r.json()).then(setData);
  useEffect(() => {
    load();
  }, [view]);

  const events = (data?.events ?? []).filter((e) => !filter || `${e.type} ${e.subject} ${e.actor} ${e.reason ?? ""}`.toLowerCase().includes(filter.toLowerCase()));
  return (
    <div>
      <PageTitle
        title="Decision ledger"
        sub="Append-only record of what happened, who did it and why. Each entry includes the hash of the previous one, so an edited or deleted entry breaks the chain."
        right={
          <>
            {data && (data.brokenAt === null ? <Badge tone="green">Chain intact · {data.events.length} entries</Badge> : <Badge tone="red">Chain broken at #{data.brokenAt}</Badge>)}
            <Button small onClick={load}>Refresh</Button>
          </>
        }
      />
      <PageIntro purpose="A permanent record of every action on this workspace: documents received, AI extraction, approvals, awards and resets. Each entry is linked to the one before it, so any edit or deletion shows up as a broken chain." next="Check that the chain shows intact, then filter by person, supplier or line to trace a decision back to who made it and why." />
      <input aria-label="Filter ledger" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter (e.g. award, L05, Amit)" className="mb-3 w-full max-w-sm rounded-md border border-slate-300 px-2 py-1 text-sm" />
      <Card className="overflow-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-100 text-left">
            <tr><th className="px-3 py-2">#</th><th className="px-3 py-2">When</th><th className="px-3 py-2">Who</th><th className="px-3 py-2">What</th><th className="px-3 py-2">Subject</th><th className="px-3 py-2">Details</th><th className="px-3 py-2">Hash</th></tr>
          </thead>
          <tbody>
            {[...events].reverse().map((e) => (
              <tr key={e.seq} className="border-t border-slate-100 align-top">
                <td className="px-3 py-1.5 tabular">{e.seq}</td>
                <td className="px-3 py-1.5 whitespace-nowrap">{when(e.at)}</td>
                <td className="px-3 py-1.5">
                  {e.actor} <span className="text-xs text-slate-600">({e.role})</span>
                  <div className="mt-0.5">{(() => { const o = origin(e); return <Badge tone={o.tone} title={`Worked out from the recorded actor and role (${e.role})`}><span aria-hidden="true">{o.icon}</span>{o.text}</Badge>; })()}</div>
                </td>
                <td className="px-3 py-1.5"><Badge tone={/approved/.test(e.type) ? "green" : /reject|fail/.test(e.type) ? "red" : /award|fx/.test(e.type) ? "blue" : "grey"}>{e.type.replace(/_/g, " ")}</Badge></td>
                <td className="px-3 py-1.5"><code className="text-xs">{e.subject}</code></td>
                <td className="px-3 py-1.5 text-xs text-slate-700">
                  {e.reason && <p>“{e.reason}”</p>}
                  {e.after !== undefined && <details><summary className="cursor-pointer text-slate-600">data</summary><pre className="max-w-md overflow-auto whitespace-pre-wrap">{JSON.stringify(e.after, null, 1)}</pre></details>}
                </td>
                <td className="px-3 py-1.5 font-mono text-xs text-slate-600" title={e.hash}>{e.hash.slice(0, 10)}…</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

export default function Page() {
  return (
    <Ready>
      <Ledger />
    </Ready>
  );
}
