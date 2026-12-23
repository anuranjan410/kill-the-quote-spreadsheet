/**
 * Workflow stages for the stepper. This is WORKFLOW status (where is the process), not DATA status
 * (is this value verified). It only reads counts the app already computes, so it can never disagree
 * with the comparison, exceptions or award pages.
 */
export type StageStatus = "NOT_STARTED" | "IN_PROGRESS" | "NEEDS_ATTENTION" | "BLOCKED" | "READY_FOR_REVIEW" | "COMPLETED";

export interface StageFacts {
  rfqLines: number;
  docs: { total: number; read: number; working: number; failed: number };
  /** Lines (all suppliers) that are blocked from comparison. */
  blockedLines: number;
  blocking: number;
  /** Of the blocking items, how many need the buyer (the rest wait for finance). Optional. */
  blockingForBuyer?: number;
  review: number;
  awards: { pending: number; approved: number; rejected: number; stale: number };
}

export interface Stage {
  key: "define" | "collect" | "compare" | "resolve" | "award" | "record";
  n: number;
  name: string;
  status: StageStatus;
  detail: string;
  owner: "Buyer" | "Finance" | "Buyer and finance";
  next: string;
  href: string;
}

export const STAGE_STATUS_LABEL: Record<StageStatus, string> = {
  NOT_STARTED: "Not started",
  IN_PROGRESS: "In progress",
  NEEDS_ATTENTION: "Needs attention",
  BLOCKED: "Blocked",
  READY_FOR_REVIEW: "Waiting for review",
  COMPLETED: "Done",
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function computeStages(f: StageFacts): Stage[] {
  const { docs, awards } = f;
  const anyRead = docs.read > 0;
  const allRead = docs.total > 0 && docs.read === docs.total;
  const award = awards;

  const collect: Stage = (() => {
    const base = { key: "collect" as const, n: 2, name: "Collect and read", owner: "Buyer" as const, href: "/" };
    const detail = `${docs.read} of ${docs.total} documents read`;
    if (docs.failed > 0) return { ...base, status: "NEEDS_ATTENTION", detail: `${detail}, ${plural(docs.failed, "failed")}`, next: "Retry the failed documents" };
    if (allRead) return { ...base, status: "COMPLETED", detail, next: "Nothing left to read" };
    if (anyRead || docs.working > 0) return { ...base, status: "IN_PROGRESS", detail, next: "Wait for reading to finish" };
    return { ...base, status: "NOT_STARTED", detail, next: "Press Process all on the Inbox" };
  })();

  const compare: Stage = (() => {
    const base = { key: "compare" as const, n: 3, name: "Compare", owner: "Buyer" as const, href: "/compare" };
    if (!anyRead) return { ...base, status: "NOT_STARTED", detail: "Waiting for documents", next: "Read the documents first" };
    if (f.blockedLines > 0) return { ...base, status: "NEEDS_ATTENTION", detail: `${plural(f.blockedLines, "supplier price")} cannot be compared yet`, next: "Open a blocked cell to see why" };
    if (f.docs.read < f.docs.total) return { ...base, status: "IN_PROGRESS", detail: "No price is blocked so far, but some documents are not read yet", next: "Finish reading the documents" };
    return { ...base, status: "COMPLETED", detail: "No supplier price is blocked", next: "Review the comparison" };
  })();

  const resolve: Stage = (() => {
    const base = { key: "resolve" as const, n: 4, name: "Resolve issues", owner: "Buyer and finance" as const, href: "/exceptions" };
    if (!anyRead) return { ...base, status: "NOT_STARTED", detail: "Waiting for documents", next: "Read the documents first" };
    if (f.blocking > 0 || f.review > 0)
      return { ...base, status: "NEEDS_ATTENTION", detail: `${f.blocking} blocking${f.blockingForBuyer !== undefined && f.blockingForBuyer !== f.blocking ? ` (${f.blockingForBuyer} need the buyer, ${f.blocking - f.blockingForBuyer} wait for finance)` : ""}, ${f.review} to check`, next: f.blocking > 0 ? "Resolve the blocking items" : "Check the flagged items" };
    return { ...base, status: "COMPLETED", detail: "No open issues", next: "Move on to the award" };
  })();

  const awardStage: Stage = (() => {
    const base = { key: "award" as const, n: 5, name: "Award and approve", owner: "Buyer and finance" as const, href: "/award" };
    if (!anyRead) return { ...base, status: "NOT_STARTED", detail: "Waiting for documents", next: "Read the documents first" };
    if (award.stale > 0) return { ...base, status: "NEEDS_ATTENTION", detail: "The data changed after the award was submitted", next: "Re-run and resubmit the award" };
    if (award.rejected > 0 && award.approved === 0 && award.pending === 0) return { ...base, status: "NEEDS_ATTENTION", detail: "Finance rejected the award", next: "Read the reason and resubmit" };
    if (award.pending > 0) return { ...base, status: "READY_FOR_REVIEW", detail: "Finance has not decided yet", next: "Finance approves or rejects" };
    if (award.approved > 0) return { ...base, status: "COMPLETED", detail: "Award approved", next: "Raise the purchase order outside this prototype" };
    return { ...base, status: "IN_PROGRESS", detail: "No award submitted yet", next: "Build a scenario and submit it" };
  })();

  const record: Stage = {
    key: "record",
    n: 6,
    name: "Record the decision",
    owner: "Buyer and finance",
    href: "/ledger",
    ...(award.approved > 0 && award.stale === 0
      ? { status: "COMPLETED" as const, detail: "Decision and evidence are in the ledger", next: "Open the ledger to audit it" }
      : { status: "NOT_STARTED" as const, detail: "Starts when an award is approved", next: "Complete the award first" }),
  };

  const define: Stage = {
    key: "define",
    n: 1,
    name: "Define the RFx",
    status: "COMPLETED",
    detail: `${plural(f.rfqLines, "line")} and the questionnaire are set`,
    owner: "Buyer",
    next: "Use the RFx copilot to draft another",
    href: "/copilot",
  };

  return [define, collect, compare, resolve, awardStage, record];
}
