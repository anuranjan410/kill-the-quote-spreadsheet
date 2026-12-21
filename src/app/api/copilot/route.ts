import { nanoid } from "nanoid";
import { z } from "zod";
import type { OutboxMessage } from "@/lib/domain/types";
import { anthropic, MODEL } from "@/lib/extract/claude";
import { extractJson } from "@/lib/extract/claude";
import { draftProblems, RfqDraftSchema } from "@/lib/copilot/validate";
import { updateMeta } from "@/lib/workspace/state";
import { actorFrom, getView, json, ledger, passcodeOk, rateLimited } from "@/lib/workspace/view";

export const maxDuration = 300;

const Draft = RfqDraftSchema;

const SYSTEM = `You are an RFx copilot for an Indian manufacturer's procurement team. Turn the buyer's plain-language need into a structured RFQ draft.
- Use only what the buyer said and the context given. Where something needed is missing (quantity, spec, date), put a sensible placeholder in the draft and add a question to openQuestionsForBuyer instead of inventing it silently.
- Line ids are L01, L02, ...; question ids Q1, Q2, .... Mark questions mandatory only when they gate eligibility (certification, lead time, payment terms) and give the pass rule.
- Ask suppliers to quote per RFQ unit of measure, ex-GST, in INR, with freight stated separately. This keeps quotes comparable.
- Suppliers: pick from the approved supplier list given, by id.
- coverEmail is the invitation sent to each supplier.
- Dates: issue on or after today, clarifications before closing, closing in the future. Quantities are whole numbers.
- If the need is not something these suppliers can supply, still return the JSON with an empty lines array and explain in openQuestionsForBuyer.
Reply with one JSON object only, matching:
{"title":"","summary":"","lines":[{"id":"L01","description":"","spec":"","uom":"","qty":0}],"questions":[{"id":"Q1","text":"","mandatory":true,"rule":""}],"terms":[""],"suppliers":["id"],"timeline":{"issue":"YYYY-MM-DD","clarificationsBy":"YYYY-MM-DD","closes":"YYYY-MM-DD"},"openQuestionsForBuyer":[""],"coverEmail":{"subject":"","body":""}}`;

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("draft"), need: z.string().trim().min(20, "Describe the need in at least 20 characters.").max(4000, "Keep the request under 4,000 characters.") }),
  z.object({ action: z.literal("release"), draft: Draft, assumptionsConfirmed: z.boolean().optional() }),
]);

export async function POST(req: Request) {
  if (!passcodeOk(req)) return json({ error: "Demo passcode required" }, 401);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: parsed.error.issues[0]?.message ?? "Bad request" }, 400);
  const { state } = await getView();
  const { actor, role } = actorFrom(req);

  if (parsed.data.action === "release") {
    // Plumbing stub: messages go to the outbox, nothing is emailed.
    const d = parsed.data.draft;
    const targets = state.suppliers.filter((s) => d.suppliers.includes(s.id));
    if (!targets.length) return json({ error: "Pick at least one approved supplier" }, 400);
    const problems = draftProblems(d, new Date().toISOString().slice(0, 10), parsed.data.assumptionsConfirmed ?? false);
    if (problems.length) return json({ error: `Fix before releasing: ${problems.join(" ")}`, problems }, 400);
    const msgs: OutboxMessage[] = targets.map((s) => ({ id: nanoid(8), to: s.email, supplierId: s.id, subject: d.coverEmail.subject, body: d.coverEmail.body.replace(/\[Supplier[^\]]*\]/gi, s.contactName), createdAt: new Date().toISOString(), createdBy: actor, kind: "rfx_release", status: "queued_stub" }));
    // Idempotent: the identical invitation already queued for a supplier is not queued again (double click).
    let fresh: OutboxMessage[] = [];
    await updateMeta((m) => {
      const seen = new Set(m.outbox.filter((o) => o.kind === "rfx_release").map((o) => `${o.to}\n${o.subject}\n${o.body}`));
      fresh = msgs.filter((x) => !seen.has(`${x.to}\n${x.subject}\n${x.body}`));
      return fresh.length ? { ...m, outbox: [...m.outbox, ...fresh] } : m;
    });
    if (!fresh.length) return json({ ok: true, queued: 0, duplicate: true, message: "These invitations are already in the outbox." });
    await ledger({ actor, role, type: "rfx_released_stub", subject: `rfx:${d.title.slice(0, 40)}`, after: { suppliers: targets.map((s) => s.id), lines: d.lines.length, questions: d.questions.length } });
    return json({ ok: true, queued: fresh.length });
  }

  if (rateLimited(req, "copilot", 6)) return json({ error: "Too many drafts in a minute." }, 429);
  const context = {
    today: new Date().toISOString().slice(0, 10),
    buyerCompany: state.rfq.buyerOrg,
    approvedSuppliers: state.suppliers.map((s) => ({ id: s.id, name: s.name, city: s.city })),
    policy: state.policy,
  };
  const res = await anthropic()
    .messages.stream({ model: MODEL(), max_tokens: 16000, system: SYSTEM, output_config: { effort: "medium" }, messages: [{ role: "user", content: `Context: ${JSON.stringify(context)}\n\nBuyer's need:\n${parsed.data.need}` }] })
    .finalMessage();
  if (res.stop_reason === "refusal") return json({ error: "The model declined this request." }, 422);
  const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  const r = Draft.safeParse((() => { try { return extractJson(text); } catch { return null; } })());
  if (!r.success) return json({ error: "Draft did not come back in the expected shape. Try again." }, 502);
  await ledger({ actor, role, type: "rfx_drafted", subject: `rfx:${r.data.title.slice(0, 40)}`, after: { lines: r.data.lines.length, questions: r.data.questions.length } });
  return json({ draft: r.data });
}
