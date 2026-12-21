import { z } from "zod";

/** RFQ draft as the copilot returns it and the buyer edits it. Shared by the page and the API. */
export const RfqDraftSchema = z.object({
  title: z.string(),
  summary: z.string(),
  lines: z.array(z.object({ id: z.string(), description: z.string(), spec: z.string(), uom: z.string(), qty: z.number() })),
  questions: z.array(z.object({ id: z.string(), text: z.string(), mandatory: z.boolean(), rule: z.string() })),
  terms: z.array(z.string()),
  suppliers: z.array(z.string()),
  timeline: z.object({ issue: z.string(), clarificationsBy: z.string(), closes: z.string() }),
  openQuestionsForBuyer: z.array(z.string()),
  coverEmail: z.object({ subject: z.string(), body: z.string() }),
});
export type RfqDraft = z.infer<typeof RfqDraftSchema>;

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const validDate = (s: string) => ISO.test(s) && !Number.isNaN(Date.parse(s));

/**
 * Everything that must be fixed before the draft can be released, in plain words. Empty list = ready.
 * `today` is YYYY-MM-DD; `assumptionsConfirmed` is the buyer's tick that they reviewed the copilot's open questions.
 */
export function draftProblems(d: RfqDraft, today: string, assumptionsConfirmed: boolean): string[] {
  const p: string[] = [];
  if (d.title.trim().length < 5) p.push("Give the RFQ a title (at least 5 characters).");

  if (!d.lines.length) p.push("Add at least one line item.");
  const seen = new Set<string>();
  for (const l of d.lines) {
    const id = l.id.trim() || "(line without id)";
    if (seen.has(id)) p.push(`${id} is used more than once; line ids must be unique.`);
    seen.add(id);
    if (!l.description.trim()) p.push(`${id}: add a description.`);
    if (!l.uom.trim()) p.push(`${id}: add a unit of measure (pcs, sets, rolls…).`);
    if (!(l.qty > 0)) p.push(`${id}: quantity must be more than 0.`);
    else if (!Number.isInteger(l.qty)) p.push(`${id}: quantity must be a whole number.`);
  }

  if (!d.questions.length) p.push("Add at least one supplier question (for example ISO certification).");
  for (const q of d.questions) {
    if (!q.text.trim()) p.push(`${q.id}: the question is empty.`);
    if (q.mandatory && !q.rule.trim()) p.push(`${q.id} is mandatory, so it needs a pass rule.`);
  }

  if (!d.suppliers.length) p.push("Pick at least one supplier to invite.");

  const t = d.timeline;
  const dates: [string, string][] = [["issue date", t.issue], ["clarification deadline", t.clarificationsBy], ["closing date", t.closes]];
  const bad = dates.filter(([, v]) => !validDate(v));
  for (const [name, v] of bad) p.push(`The ${name} "${v}" is not a valid date (use YYYY-MM-DD).`);
  if (!bad.length) {
    if (t.clarificationsBy < t.issue) p.push("The clarification deadline is before the issue date.");
    if (t.clarificationsBy > t.closes) p.push("The clarification deadline must be before the closing date.");
    if (t.closes <= today) p.push("The closing date must be in the future.");
  }

  if (d.coverEmail.subject.trim().length < 5) p.push("Write an email subject (at least 5 characters).");
  if (d.coverEmail.body.trim().length < 40) p.push("Write the invitation email body (at least 40 characters).");

  if (d.openQuestionsForBuyer.length && !assumptionsConfirmed)
    p.push(`Review the ${d.openQuestionsForBuyer.length} assumption(s) the copilot made and tick "I have checked these".`);
  return p;
}
