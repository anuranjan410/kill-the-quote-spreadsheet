import { nanoid } from "nanoid";
import { z } from "zod";
import type { OutboxMessage } from "@/lib/domain/types";
import { anthropic, MODEL } from "@/lib/extract/claude";
import { updateMeta } from "@/lib/workspace/state";
import { actorFrom, getView, json, ledger, passcodeOk, rateLimited } from "@/lib/workspace/view";

export const maxDuration = 120;

const Body = z.object({ supplierId: z.string(), exceptionIds: z.array(z.string()).min(1).max(20) });

const SYSTEM = `You draft clarification emails from a buyer to a packaging supplier during an RFQ.
Write one short, polite, specific email in plain business English, as the buyer.
- Ask one numbered question per open issue. Quote the supplier's own document reference (file and cell, page or line) for each, so they can find it.
- Ask only for what resolves each issue. Do not negotiate price, hint at competitors' prices, or promise an award.
- Do not invent facts beyond the issues given.
- Ask them to reply by revising or confirming in writing.
Reply with JSON only: {"subject": "...", "body": "..."}`;

export async function POST(req: Request) {
  if (!passcodeOk(req)) return json({ error: "Demo passcode required" }, 401);
  if (rateLimited(req, "clarify", 10)) return json({ error: "Too many drafts in a minute." }, 429);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Send { supplierId, exceptionIds }" }, 400);
  const { state, computed } = await getView();
  const supplier = state.suppliers.find((s) => s.id === parsed.data.supplierId);
  if (!supplier) return json({ error: "Unknown supplier" }, 404);
  // Only this supplier's exceptions are sent, so no other supplier's data can leak into the email.
  const issues = computed.exceptions.filter((e) => e.supplierId === supplier.id && parsed.data.exceptionIds.includes(e.id));
  if (!issues.length) return json({ error: "No matching open exceptions for this supplier" }, 404);

  const facts = issues.map((e, i) => {
    const row = e.rfqLineId ? computed.lines.find((r) => r.line.id === e.rfqLineId) : null;
    const cell = row?.cells[supplier.id];
    return {
      n: i + 1,
      line: row ? `${row.line.id} ${row.line.description} ${row.line.dimsMm ?? ""}`.trim() : undefined,
      issue: `${e.title}. ${e.detail}`,
      theirDocument: cell?.sourceFile,
      reference: cell?.evidence?.locator,
      whatTheyWrote: cell?.evidence?.quote,
    };
  });
  const { actor, role } = actorFrom(req);
  const res = await anthropic()
    .messages.stream({
      model: MODEL(),
      max_tokens: 4000,
      system: SYSTEM,
      output_config: { effort: "low" },
      messages: [{ role: "user", content: `RFQ ${state.rfq.id}: ${state.rfq.title}. Buyer: ${actor.replace(/\s*\(.*\)/, "")}, ${state.rfq.buyerOrg}.\nSupplier: ${supplier.name}, attention ${supplier.contactName}.\nOpen issues:\n${JSON.stringify(facts, null, 1)}` }],
    })
    .finalMessage();
  const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  let draft: { subject: string; body: string };
  try {
    const m = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
    draft = z.object({ subject: z.string().min(3), body: z.string().min(20) }).parse(JSON.parse(m));
  } catch {
    return json({ error: "Draft could not be generated. Try again." }, 502);
  }
  const msg: OutboxMessage = { id: nanoid(8), to: supplier.email, supplierId: supplier.id, subject: draft.subject, body: draft.body, createdAt: new Date().toISOString(), createdBy: actor, kind: "clarification", status: "draft" };
  await updateMeta((m) => ({ ...m, outbox: [...m.outbox, msg] }));
  await ledger({ actor, role, type: "clarification_drafted", subject: `supplier:${supplier.id}`, after: { outboxId: msg.id, exceptions: issues.map((e) => e.id) } });
  return json({ ok: true, message: msg });
}
