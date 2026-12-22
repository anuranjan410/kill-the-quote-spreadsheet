import { connection } from "next/server";
import { docChecks } from "@/lib/extract/summary";
import { getMeta } from "@/lib/workspace/state";
import { getView, json } from "@/lib/workspace/view";

export async function GET() {
  // Read at request time only: a build must never open the database.
  await connection();
  const { state, computed } = await getView();
  const { seededAt } = await getMeta();
  return json({
    seededAt,
    rfq: state.rfq,
    documents: state.documents,
    fx: state.fx,
    policy: state.policy,
    outbox: state.outbox,
    awards: state.awards,
    overrides: state.overrides,
    extractionsMeta: Object.fromEntries(
      Object.entries(state.extractions).map(([id, x]) => [id, { summary: x.summary, model: x.model, durationMs: x.durationMs, extractedAt: x.extractedAt, kind: x.revision.kind, lines: x.lines.length, warnings: x.warnings, suspicious: x.suspicious, checks: docChecks(x) }]),
    ),
    computed,
    model: process.env.CLAUDE_MODEL || "claude-opus-5-5",
  });
}
