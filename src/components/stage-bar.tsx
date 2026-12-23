"use client";

import Link from "next/link";
import { awardDrift } from "@/lib/award/drift";
import { computeStages, STAGE_STATUS_LABEL, type StageFacts, type StageStatus } from "@/lib/workspace/stages";
import { exceptionOwner } from "./my-work";
import { cx } from "./ui";
import { useWorkspace } from "./workspace";

const LOOK: Record<StageStatus, { icon: string; ring: string; text: string }> = {
  NOT_STARTED: { icon: "○", ring: "border-slate-200 bg-white", text: "text-slate-600" },
  IN_PROGRESS: { icon: "◐", ring: "border-blue-300 bg-blue-50", text: "text-blue-900" },
  NEEDS_ATTENTION: { icon: "!", ring: "border-amber-300 bg-amber-50", text: "text-amber-900" },
  BLOCKED: { icon: "✕", ring: "border-rose-300 bg-rose-50", text: "text-rose-900" },
  READY_FOR_REVIEW: { icon: "⧖", ring: "border-teal-300 bg-teal-50", text: "text-teal-900" },
  COMPLETED: { icon: "✓", ring: "border-emerald-300 bg-emerald-50", text: "text-emerald-900" },
};

export function StageBar() {
  const { view } = useWorkspace();
  if (!view) return null;
  const c = view.computed;
  const docs = view.documents;
  const exc = c.exceptions;
  const facts: StageFacts = {
    rfqLines: view.rfq.lines.length,
    docs: {
      total: docs.length,
      read: docs.filter((d) => d.status === "extracted").length,
      working: docs.filter((d) => d.status === "queued" || d.status === "processing").length,
      failed: docs.filter((d) => d.status === "failed").length,
    },
    blockedLines: c.suppliers.reduce((n, s) => n + s.coverage.blocked, 0),
    blocking: exc.filter((e) => e.severity === "blocking").length,
    blockingForBuyer: exc.filter((e) => e.severity === "blocking" && exceptionOwner(e) === "buyer").length,
    review: exc.filter((e) => e.severity === "review").length,
    awards: (() => {
      // Only the latest award decides the stage. Older, superseded ones must not hold it back.
      const latest = view.awards[view.awards.length - 1];
      const drifted = !!latest && ((latest.status === "PENDING_APPROVAL" && latest.inputHash !== c.inputHash) || (latest.status === "APPROVED" && awardDrift(latest, c)));
      return {
        pending: latest && latest.status === "PENDING_APPROVAL" && !drifted ? 1 : 0,
        approved: latest && latest.status === "APPROVED" && !drifted ? 1 : 0,
        rejected: latest && latest.status === "REJECTED" ? 1 : 0,
        stale: drifted ? 1 : 0,
      };
    })(),
  };
  const stages = computeStages(facts);
  const current = stages.find((s) => s.status !== "COMPLETED") ?? stages[stages.length - 1];
  return (
    <nav aria-label="Sourcing progress" className="border-b border-slate-200 bg-slate-50">
      <div className="mx-auto max-w-[1400px] px-4 py-2">
        <ol role="list" className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
          {stages.map((s) => {
            const look = LOOK[s.status];
            return (
              <li key={s.key}>
                <Link href={s.href} aria-current={s.key === current.key ? "step" : undefined} className={cx("block rounded-md border px-2 py-1.5 text-xs", look.ring, s.key === current.key && "ring-2 ring-brand")}>
                  <span className={cx("flex items-center gap-1.5 font-semibold", look.text)}>
                    <span aria-hidden="true">{look.icon}</span>
                    <span>{s.n}. {s.name}</span>
                  </span>
                  <span className="block text-slate-700">{STAGE_STATUS_LABEL[s.status]}: {s.detail}</span>
                </Link>
              </li>
            );
          })}
        </ol>
        <p className="mt-1.5 text-xs text-slate-700">
          <b>Next:</b> {current.next} <span className="text-slate-600">· owner: {current.owner}</span>{" "}
          <Link href={current.href} className="font-medium text-blue-700 underline">Go to {current.name.toLowerCase()}</Link>
        </p>
      </div>
    </nav>
  );
}
