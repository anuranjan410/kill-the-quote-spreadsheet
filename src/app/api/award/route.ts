import { nanoid } from "nanoid";
import { z } from "zod";
import { runScenario } from "@/lib/award/scenarios";
import type { AwardRecord } from "@/lib/domain/types";
import { updateMeta } from "@/lib/workspace/state";
import { actorFrom, getView, json, ledger, passcodeOk } from "@/lib/workspace/view";

export const ParamsSchema = z.object({
  qualification: z.enum(["pass_only", "pass_and_review", "any"]).optional(),
  excludeSuppliers: z.array(z.string()).optional(),
  onlySuppliers: z.array(z.string()).optional(),
  includePartial: z.boolean().optional(),
  maxSuppliers: z.number().int().min(1).max(5).nullable().optional(),
  applyCapacity: z.boolean().optional(),
  applyConditionalDiscounts: z.boolean().optional(),
  freightAllowancePct: z.number().min(0).max(30).nullable().optional(),
  hypotheticalUsdInr: z.number().positive().max(200).nullable().optional(),
  lines: z.array(z.string()).optional(),
});

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("run"), params: ParamsSchema }),
  z.object({ action: z.literal("submit"), params: ParamsSchema, note: z.string().min(3), exclusionsAcknowledged: z.boolean() }),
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

  if (b.action === "submit") {
    const r = runScenario(computed, state.rfq, b.params);
    const gate: string[] = [];
    // Any what-if FX rate blocks submission, even if no USD quote won a line: the saved scenario must contain only approved inputs.
    if (r.hypothetical || r.params.hypotheticalUsdInr) gate.push("Scenario uses an unapproved what-if FX rate. Remove it or have finance approve a rate.");
    if (r.infeasible.length) gate.push(...r.infeasible);
    if (r.unawardable.length && !b.exclusionsAcknowledged) gate.push(`${r.unawardable.length} line(s) cannot be awarded; acknowledge them as excluded first.`);
    if (r.params.applyConditionalDiscounts) gate.push("Award totals may not include conditional discounts; submit the base case.");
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
    await updateMeta((m) => ({ ...m, awards: [...m.awards, rec] }));
    await ledger({ actor, role, type: "award_submitted", subject: `award:${rec.id}`, after: { total: rec.total, lines: rec.allocation.length, excluded: rec.excluded.length, inputHash: rec.inputHash, params: b.params }, reason: b.note });
    return json({ ok: true, award: rec });
  }

  // decide
  if (role !== "approver") return json({ error: "Only the approver role can approve or reject an award." }, 403);
  const rec = state.awards.find((a) => a.id === b.id);
  if (!rec) return json({ error: "Unknown award" }, 404);
  if (rec.status !== "PENDING_APPROVAL") return json({ error: `Award is already ${rec.status}` }, 409);
  if (rec.submittedBy === actor) return json({ error: "The submitter cannot approve their own award." }, 403);
  if (b.decision === "APPROVED" && rec.inputHash !== computed.inputHash)
    return json({ error: "STALE: the comparison changed after this award was submitted. Re-run the scenario and resubmit.", stale: true }, 409);
  await updateMeta((m) => ({ ...m, awards: m.awards.map((a) => (a.id === b.id ? { ...a, status: b.decision, decidedBy: actor, decidedAt: new Date().toISOString(), comment: b.comment } : a)) }));
  await ledger({ actor, role, type: b.decision === "APPROVED" ? "award_approved" : "award_rejected", subject: `award:${b.id}`, after: { total: rec.total }, reason: b.comment });
  return json({ ok: true });
}
