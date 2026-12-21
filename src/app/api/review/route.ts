import { z } from "zod";
import type { Override } from "@/lib/domain/types";
import { RFQ } from "@/lib/seed/rfq";
import { getMeta, updateMeta } from "@/lib/workspace/state";
import { actorFrom, approverPinRefusal, json, ledger, passcodeOk, staleWorkspace } from "@/lib/workspace/view";

const VALUE_DECISIONS = new Set(["accept_value", "correct_value", "reject_value", "pick_formula_value", "confirm_historical", "set_weight", "accept_answer"]);

const Basis = z.object({ per: z.number().positive(), unit: z.enum(["pcs", "sets", "rolls", "sheets", "kg", "bundle"]), bundleSize: z.number().positive().nullable().optional() });
const Body = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("accept_value"), supplierId: z.string(), rfqLineId: z.string(), reason: z.string().optional() }),
  z.object({ kind: z.literal("correct_value"), supplierId: z.string(), rfqLineId: z.string(), price: z.number().positive(), currency: z.enum(["INR", "USD"]), basis: Basis, reason: z.string().min(3) }),
  z.object({ kind: z.literal("reject_value"), supplierId: z.string(), rfqLineId: z.string(), reason: z.string().min(3) }),
  z.object({ kind: z.literal("pick_formula_value"), supplierId: z.string(), rfqLineId: z.string(), choice: z.enum(["cached", "computed"]), reason: z.string().optional() }),
  z.object({ kind: z.literal("accept_alternative"), supplierId: z.string(), rfqLineId: z.string(), reason: z.string().min(3) }),
  z.object({ kind: z.literal("confirm_historical"), supplierId: z.string(), rfqLineId: z.string(), reason: z.string().optional() }),
  z.object({ kind: z.literal("set_weight"), rfqLineId: z.string(), weightKgPerUnit: z.number().positive(), reason: z.string().min(3) }),
  z.object({ kind: z.literal("accept_answer"), supplierId: z.string(), questionId: z.string(), result: z.enum(["PASS", "FAIL", "NEEDS_REVIEW", "NOT_STATED"]), reason: z.string().min(3) }),
  z.object({ kind: z.literal("approve_fx"), currency: z.literal("USD"), inrPerUnit: z.number().min(50, "FX rate below ₹50/USD is implausible").max(150, "FX rate above ₹150/USD is implausible"), source: z.string().trim().min(5, "Give the rate source and date") }),
  z.object({ kind: z.literal("undo"), index: z.number().int().nonnegative() }),
]);

export async function POST(req: Request) {
  if (!passcodeOk(req)) return json({ error: "Demo passcode required" }, 401);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") }, 400);
  const { actor, role } = actorFrom(req);
  const b = parsed.data;
  const at = new Date().toISOString();
  const stale = await staleWorkspace(req);
  if (stale) return json({ error: stale }, 409);
  const pin = await approverPinRefusal(req, role);
  if (pin) return pin;

  // Segregation of duties: the finance approver approves rates and awards but does not edit supplier values.
  if (VALUE_DECISIONS.has(b.kind) && role !== "buyer") return json({ error: "Only the buyer can change or confirm supplier values. The approver approves FX rates and awards." }, 403);

  if (b.kind === "set_weight" || b.kind === "correct_value") {
    const line = RFQ.lines.find((l) => l.id === b.rfqLineId);
    if (!line) return json({ error: `Unknown RFQ line ${b.rfqLineId}` }, 400);
    if (b.kind === "set_weight") {
      const lo = Math.round(line.weightKgPerUnit * 0.2 * 1000) / 1000;
      const hi = Math.round(line.weightKgPerUnit * 5 * 1000) / 1000;
      if (b.weightKgPerUnit < lo || b.weightKgPerUnit > hi)
        return json({ error: `Box weight must be between ${lo} kg and ${hi} kg for ${line.id} (spec weight ${line.weightKgPerUnit} kg). Check the unit: is it in grams?` }, 400);
    } else if (!["kg", "bundle", line.uom].includes(b.basis.unit)) {
      return json({ error: `${line.id} is bought in ${line.uom}. A price per ${b.basis.unit} can't be converted safely; enter it per ${line.uom}, per kg or per bundle.` }, 400);
    }
  }

  if (b.kind === "approve_fx") {
    // FX approval is a finance decision.
    if (role !== "approver") return json({ error: "Only the approver role can approve an FX rate." }, 403);
    // Idempotent: the same rate and source as the rate in force is not recorded twice (double click).
    let dup = false;
    await updateMeta((m) => {
      const cur = [...m.fx].reverse().find((f) => f.currency === b.currency);
      dup = !!cur && cur.inrPerUnit === b.inrPerUnit && cur.source === b.source;
      return dup ? m : { ...m, fx: [...m.fx, { currency: b.currency, inrPerUnit: b.inrPerUnit, source: b.source, approvedBy: actor, at }] };
    });
    if (dup) return json({ ok: true, duplicate: true, message: "This rate is already approved." });
    await ledger({ actor, role, type: "fx_approved", subject: `fx:${b.currency}`, after: { inrPerUnit: b.inrPerUnit, source: b.source } });
    return json({ ok: true });
  }
  if (b.kind === "undo") {
    let removed: Override | undefined;
    const meta = await getMeta();
    const target = meta.overrides[b.index];
    if (!target) return json({ error: "That decision no longer exists. Reload the page." }, 409);
    if (role !== "buyer" && target.kind !== "accept_alternative") return json({ error: "Only the buyer can undo a decision on supplier values." }, 403);
    await updateMeta((m) => {
      removed = m.overrides[b.index];
      return { ...m, overrides: m.overrides.filter((_, i) => i !== b.index) };
    });
    if (removed) await ledger({ actor, role, type: "decision_reverted", subject: "supplierId" in removed ? `${removed.supplierId}/${"rfqLineId" in removed ? removed.rfqLineId : removed.questionId}` : `line:${removed.rfqLineId}`, before: removed });
    return json({ ok: true });
  }
  if (b.kind === "accept_alternative" && role !== "approver" && !/quality|meera/i.test(actor)) {
    // Kept simple: technical deviations need a named Quality sign-off in the reason.
    if (!/quality/i.test(b.reason)) return json({ error: "Accepting an alternative spec needs a Quality sign-off: mention who in Quality approved it." }, 400);
  }
  const o = { ...b, at, by: actor } as Override;
  await updateMeta((m) => ({ ...m, overrides: [...m.overrides, o] }));
  const subject = "supplierId" in b ? `${b.supplierId}/${"rfqLineId" in b ? b.rfqLineId : b.questionId}` : `line:${b.rfqLineId}`;
  await ledger({ actor, role, type: b.kind, subject, after: b, reason: "reason" in b ? b.reason : undefined });
  return json({ ok: true });
}
