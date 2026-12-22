import { nanoid } from "nanoid";
import { z } from "zod";
import { evidenceGate } from "@/lib/award/evidence";
import { runScenario } from "@/lib/award/scenarios";
import type { AwardRecord } from "@/lib/domain/types";
import { updateMeta } from "@/lib/workspace/state";
import { actorFrom, approverPinRefusal, getView, json, ledger, passcodeOk, staleWorkspace } from "@/lib/workspace/view";

import { ParamsSchema } from "@/lib/award/params";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("run"), params: ParamsSchema }),
  z.object({ action: z.literal("submit"), params: ParamsSchema, note: z.string().min(3), exclusionsAcknowledged: z.boolean(), aiOnlyAcknowledged: z.boolean().default(false) }),
  z.object({ action: z.literal("decide"), id: z.string(), decision: z.enum(["APPROVED", "REJECTED"]), comment: z.string().min(3) }),
]);

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") }, 400);
  const b = parsed.data;
  const { state, computed } = await getView();

  if (b.action === "run") return json(runScenario(computed, state.rfq, b.params));

  if (!passcodeOk(req)) return json({ error: "Demo passcode required" }, 401);
  const { actor, role } = actorFrom(req);

  const stale = await staleWorkspace(req);
  if (stale) return json({ error: stale }, 409);

  if (b.action === "submit") {
    if (role !== "buyer") return json({ error: "Only the buyer submits an award; the approver decides on it." }, 403);
    const r = runScenario(computed, state.rfq, b.params);
    const gate: string[] = [];
    // Any what-if FX rate blocks submission, even if no USD quote won a line: the saved scenario must contain only approved inputs.
    if (r.hypothetical || r.params.hypotheticalUsdInr) gate.push("Scenario uses an unapproved what-if FX rate. Remove it or have finance approve a rate.");
    if (r.infeasible.length) gate.push(...r.infeasible);
    if (r.unawardable.length && !b.exclusionsAcknowledged) gate.push(`${r.unawardable.length} line(s) cannot be awarded; acknowledge them as excluded first.`);
    if (r.params.applyConditionalDiscounts) gate.push("Award totals may not include conditional discounts; submit the base case.");
    if (r.params.qualification !== "pass_only") gate.push("Only suppliers that passed qualification can be awarded; set qualification to pass only (resolve review items first).");
    if (!r.allocation.length) gate.push("This scenario awards no lines.");
    const ev = evidenceGate(r.allocation, computed);
    if (ev.blocked.length) gate.push(`${ev.blocked.length} awarded price(s) (${ev.blocked.join(", ")}) have no matching quote in the supplier's document. Confirm or correct each value first, or exclude the supplier.`);
    if (ev.needsAck.length && !b.aiOnlyAcknowledged) gate.push(`${ev.needsAck.length} awarded price(s) (${ev.needsAck.join(", ")}) rest on a photo reading or evidence that code could not match. Confirm each value, or acknowledge that they are AI-read only.`);
    if (gate.length) return json({ error: "Award gate", gate }, 409);
    const rec: AwardRecord = {
      id: nanoid(8),
      scenarioParams: b.params,
      inputHash: r.inputHash,
      allocation: r.allocation.map((a) => ({ rfqLineId: a.rfqLineId, supplierId: a.supplierId, inrPerUnit: a.inrPerUnit, value: a.value })),
      excluded: r.unawardable,
      total: r.total,
      status: "PENDING_APPROVAL",
      submittedBy: actor,
      submittedAt: new Date().toISOString(),
      note: b.note,
    };
    // Idempotent: the same scenario on the same inputs, already pending from the same person, is not filed twice.
    let existing: AwardRecord | undefined;
    await updateMeta((m) => {
      existing = m.awards.find((a) => a.status === "PENDING_APPROVAL" && a.submittedBy === actor && a.inputHash === rec.inputHash && JSON.stringify(a.scenarioParams) === JSON.stringify(b.params));
      return existing ? m : { ...m, awards: [...m.awards, rec] };
    });
    if (existing) return json({ ok: true, award: existing, duplicate: true, message: "This award is already waiting for approval." });
    await ledger({ actor, role, type: "award_submitted", subject: `award:${rec.id}`, after: { total: rec.total, lines: rec.allocation.length, excluded: rec.excluded.length, inputHash: rec.inputHash, params: b.params, aiOnlyAcknowledged: ev.needsAck.length ? ev.needsAck : undefined }, reason: b.note });
    return json({ ok: true, award: rec });
  }

  // decide
  if (role !== "approver") return json({ error: "Only the approver role can approve or reject an award." }, 403);
  const pin = await approverPinRefusal(req, role);
  if (pin) return pin;
  const rec = state.awards.find((a) => a.id === b.id);
  if (!rec) return json({ error: "Unknown award" }, 404);
  if (rec.status !== "PENDING_APPROVAL") return json({ error: `Award is already ${rec.status}` }, 409);
  if (rec.submittedBy === actor) return json({ error: "The submitter cannot approve their own award." }, 403);
  if (b.decision === "APPROVED" && rec.inputHash !== computed.inputHash)
    return json({ error: "STALE: the comparison changed after this award was submitted. Re-run the scenario and resubmit.", stale: true }, 409);
  // Re-check inside the store update so two concurrent decisions cannot both succeed.
  let raced = false;
  await updateMeta((m) => {
    const cur = m.awards.find((a) => a.id === b.id);
    if (!cur || cur.status !== "PENDING_APPROVAL") { raced = true; return m; }
    return { ...m, awards: m.awards.map((a) => (a.id === b.id ? { ...a, status: b.decision, decidedBy: actor, decidedAt: new Date().toISOString(), comment: b.comment } : a)) };
  });
  if (raced) return json({ error: "Award was decided by someone else a moment ago." }, 409);
  await ledger({ actor, role, type: b.decision === "APPROVED" ? "award_approved" : "award_rejected", subject: `award:${b.id}`, after: { total: rec.total }, reason: b.comment });
  return json({ ok: true });
}
