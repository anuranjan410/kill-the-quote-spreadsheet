import { z } from "zod";
import type { Override } from "@/lib/domain/types";
import { updateMeta } from "@/lib/workspace/state";
import { actorFrom, json, ledger, passcodeOk } from "@/lib/workspace/view";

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

  if (b.kind === "approve_fx") {
    // FX approval is a finance decision.
    if (role !== "approver") return json({ error: "Only the approver role can approve an FX rate." }, 403);
    await updateMeta((m) => ({ ...m, fx: [...m.fx, { currency: b.currency, inrPerUnit: b.inrPerUnit, source: b.source, approvedBy: actor, at }] }));
    await ledger({ actor, role, type: "fx_approved", subject: `fx:${b.currency}`, after: { inrPerUnit: b.inrPerUnit, source: b.source } });
    return json({ ok: true });
  }
  if (b.kind === "undo") {
    let removed: Override | undefined;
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
