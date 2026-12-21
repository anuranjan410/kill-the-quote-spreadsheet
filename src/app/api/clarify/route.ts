import { nanoid } from "nanoid";
import { z } from "zod";
import type { OutboxMessage } from "@/lib/domain/types";
import { clarificationFacts } from "@/lib/clarify/facts";
import { anthropic, MODEL } from "@/lib/extract/claude";
import { updateMeta } from "@/lib/workspace/state";
import { actorFrom, getView, json, ledger, passcodeOk, rateLimited } from "@/lib/workspace/view";

export const maxDuration = 120;

const Body = z.object({ supplierId: z.string(), exceptionIds: z.array(z.string()).min(1).max(60), tone: z.enum(["polite", "firm", "brief"]).optional() });
const TONE = {
  polite: "Tone: warm and polite.",
  firm: "Tone: courteous but firm. State that quotes with these open points cannot be evaluated until they are answered, and ask for a reply by the reply-by date given in the message.",
  brief: "Tone: very short. A one-line opener, then the numbered questions, nothing else.",
} as const;

const SYSTEM = `You draft clarification emails from a buyer to a packaging supplier during an RFQ.
Write one short, polite, specific email in plain business English, as the buyer.
- Ask one numbered question per kind of issue. When several lines share the same issue (for example values read from a photo), ask once and list the line ids. Quote the supplier's own document reference (file and cell, page or line) for each, so they can find it.
- Ask only for what resolves each issue. Do not negotiate price, hint at competitors' prices, or promise an award.
- Do not invent facts beyond the issues given.
- Put text in quotation marks, or say "your document states", only for words that appear in whatTheyWrote. If an issue says a value was assumed, inferred or not stated, say it was unclear and ask; never present it as something they wrote.
- Never leave placeholders such as [date] or [name]. Use the reply-by date and buyer name exactly as given.
- Sign off with the buyer's name and company exactly as given; do not add a surname or job title.
- Ask them to reply by revising or confirming in writing.
Reply with JSON only: {"subject": "...", "body": "..."}`;

/** Two working days (Mon–Fri) after `from`, as DD-Mon-YYYY. Computed in code so the email never carries a placeholder. */
function replyBy(from: Date): string {
  const d = new Date(from);
  let n = 0;
  while (n < 2) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) n++;
  }
  return `${String(d.getDate()).padStart(2, "0")}-${d.toLocaleString("en-GB", { month: "short" })}-${d.getFullYear()}`;
}

export async function POST(req: Request) {
  if (!passcodeOk(req)) return json({ error: "Demo passcode required" }, 401);
  if (rateLimited(req, "clarify", 10)) return json({ error: "Too many drafts in a minute." }, 429);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Pick between 1 and 60 open items for one supplier, then draft again." }, 400);
  const { state, computed } = await getView();
  const supplier = state.suppliers.find((s) => s.id === parsed.data.supplierId);
  if (!supplier) return json({ error: "Unknown supplier" }, 404);
  // Only this supplier's own exceptions and evidence are sent, so no competitor data can leak into the email.
  const facts = clarificationFacts(computed, supplier.id, parsed.data.exceptionIds);
  if (!facts.length) return json({ error: "No matching open exceptions for this supplier" }, 404);
  const issueIds = computed.exceptions.filter((e) => e.supplierId === supplier.id && parsed.data.exceptionIds.includes(e.id)).map((e) => e.id);
  const { actor, role } = actorFrom(req);
  const res = await anthropic()
    .messages.stream({
      model: MODEL(),
      max_tokens: 4000,
      system: `${SYSTEM}\n${TONE[parsed.data.tone ?? "polite"]}`,
      output_config: { effort: "low" },
      messages: [{ role: "user", content: `RFQ ${state.rfq.id}: ${state.rfq.title}. Buyer: ${actor.replace(/\s*\(.*\)/, "")}, ${state.rfq.buyerOrg}.\nReply-by date: ${replyBy(new Date())}.\nSupplier:${supplier.name}, attention ${supplier.contactName}.\nOpen issues:\n${JSON.stringify(facts, null, 1)}` }],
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
  if (/\[(?:DD|date|name|insert|TBD|TBC|TO BE)[^\]]*\]/i.test(`${draft.subject} ${draft.body}`))
    return json({ error: "The draft still contained a placeholder, so it was not saved. Draft again." }, 502);
  const msg: OutboxMessage = { id: nanoid(8), to: supplier.email, supplierId: supplier.id, subject: draft.subject, body: draft.body, createdAt: new Date().toISOString(), createdBy: actor, kind: "clarification", status: "draft" };
  await updateMeta((m) => ({ ...m, outbox: [...m.outbox, msg] }));
  await ledger({ actor, role, type: "clarification_drafted", subject: `supplier:${supplier.id}`, after: { outboxId: msg.id, exceptions: issueIds } });
  return json({ ok: true, message: msg });
}
