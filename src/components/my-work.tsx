"use client";

import Link from "next/link";
import { awardDrift } from "@/lib/award/drift";
import type { Computed } from "@/lib/compute";
import type { AwardRecord } from "@/lib/domain/types";
import { Badge, Card } from "./ui";
import { inrBig, useWorkspace, type Role } from "./workspace";

type Exc = Computed["exceptions"][number];

/** Who has to act on an exception. Approving a USD rate is finance's call; everything else is the buyer's. */
export function exceptionOwner(e: Exc): Role {
  return e.actions.includes("approve_fx") ? "approver" : "buyer";
}

export const ROLE_LOOK: Record<Role, { band: string; chip: string; who: string; can: string }> = {
  buyer: {
    band: "bg-blue-700",
    chip: "bg-blue-50 text-blue-900 ring-blue-200",
    who: "Priya · Category buyer",
    can: "Reads quotes, resolves exceptions, corrects values, submits the award.",
  },
  approver: {
    band: "bg-amber-600",
    chip: "bg-amber-50 text-amber-900 ring-amber-200",
    who: "Amit · Finance approver",
    can: "Approves the USD rate and approves or rejects awards. Cannot edit supplier values.",
  },
};

/** Work items for the current role, derived from the same live data, so both roles always see the same truth. */
export function workFor(role: Role, c: Computed, awards: AwardRecord[], actor: string) {
  const usdBlocked = c.exceptions.filter((e) => exceptionOwner(e) === "approver");
  const usdSuppliers = [...new Set(usdBlocked.map((e) => e.supplierId))];
  const pending = awards.filter((a) => a.status === "PENDING_APPROVAL");
  if (role === "approver") {
    return {
      items: [
        ...(usdSuppliers.length
          ? [{ key: "fx", tone: "red" as const, text: `Approve a USD rate: ${usdBlocked.length} line(s) from ${usdSuppliers.length} supplier(s) are excluded until you do`, href: "/exceptions?owner=approver", cta: "Review USD lines" }]
          : []),
        ...awards.filter((a) => a.status === "APPROVED" && awardDrift(a, c)).map((a) => ({ key: `d${a.id}`, tone: "amber" as const, text: `You approved ${a.id}, but ${awardDrift(a, c)!.replace(/^The data/, "the data")}`, href: "/award", cta: "See what changed" })),
        ...pending.map((a) => ({
          key: a.id,
          tone: (a.inputHash === c.inputHash ? "amber" : "red") as "amber" | "red",
          text: `Award ${a.id} by ${a.submittedBy.replace(/\s*\(.*\)/, "")}: ${inrBig(a.total)} for ${a.allocation.length} lines${a.inputHash === c.inputHash ? "" : " · STALE, data changed since submission"}`,
          href: "/award",
          cta: "Approve or reject",
        })),
      ],
      done: awards.filter((a) => a.decidedBy === actor).length,
    };
  }
  const mine = c.exceptions.filter((e) => exceptionOwner(e) === "buyer");
  const blocking = mine.filter((e) => e.severity === "blocking").length;
  const review = mine.filter((e) => e.severity === "review").length;
  const rejected = awards.filter((a) => a.status === "REJECTED" && a.submittedBy === actor);
  const stale = pending.filter((a) => a.submittedBy === actor && a.inputHash !== c.inputHash);
  return {
    items: [
      ...(blocking ? [{ key: "b", tone: "red" as const, text: `${blocking} blocking item(s): these lines are excluded from totals until you resolve them`, href: "/exceptions?owner=buyer&sev=blocking", cta: "Resolve" }] : []),
      ...(review ? [{ key: "r", tone: "amber" as const, text: `${review} item(s) to check (photo reads, low confidence, qualification answers)`, href: "/exceptions?owner=buyer&sev=review", cta: "Check" }] : []),
      ...(usdSuppliers.length ? [{ key: "w", tone: "grey" as const, text: `Waiting on finance: USD rate for ${usdBlocked.length} line(s)`, href: "/exceptions?owner=approver", cta: "See lines" }] : []),
      ...awards.filter((a) => a.status === "APPROVED" && awardDrift(a, c)).map((a) => ({ key: `d${a.id}`, tone: "red" as const, text: `Approved award ${a.id}: ${awardDrift(a, c)} Resubmit before raising a PO.`, href: "/award", cta: "Open award" })),
      ...stale.map((a) => ({ key: a.id, tone: "red" as const, text: `Your award ${a.id} is STALE: the data changed after you submitted. Re-run and resubmit.`, href: "/award", cta: "Open award" })),
      ...rejected.map((a) => ({ key: a.id, tone: "red" as const, text: `Award ${a.id} was rejected by ${a.decidedBy?.replace(/\s*\(.*\)/, "")}: “${a.comment ?? ""}”`, href: "/award", cta: "Open award" })),
      ...(pending.some((a) => a.submittedBy === actor && a.inputHash === c.inputHash) ? [{ key: "p", tone: "grey" as const, text: "Your award is waiting for finance approval", href: "/award", cta: "View" }] : []),
    ],
    done: 0,
  };
}

export function MyWork() {
  const { view, role, actor } = useWorkspace();
  const c = view!.computed;
  const look = ROLE_LOOK[role];
  const { items } = workFor(role, c, view!.awards, actor);
  return (
    <Card className="mb-5 overflow-hidden">
      <div className={`h-1.5 ${look.band}`} />
      <div className="p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold">{role === "approver" ? "Waiting for your approval" : "Your to-do before you can award"}</h2>
          <span className={`rounded-full px-2 py-0.5 text-xs ring-1 ${look.chip}`}>{look.who}: {look.can}</span>
        </div>
        {items.length === 0 ? (
          <p className="mt-2 text-sm text-slate-700">{role === "approver" ? "Nothing is waiting for you. Awards the buyer submits will appear here." : "Nothing is blocking an award. Go to the Award page to build and submit a scenario."}</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {items.map((i) => (
              <li key={i.key} className="flex flex-wrap items-center gap-2 text-sm">
                <Badge tone={i.tone}>{i.tone === "red" ? "action" : i.tone === "amber" ? "check" : "info"}</Badge>
                <span className="flex-1">{i.text}</span>
                <Link href={i.href} className="rounded-md bg-white px-2.5 py-1 text-xs font-medium ring-1 ring-slate-300 hover:bg-slate-50">{i.cta}</Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
