/**
 * Code-level screen for text in a supplier document that talks to the AI reading it.
 * The model is also told to report such text; this scan does not depend on the model, so a
 * document that fools the model still raises a SECURITY exception. It only reports, it never changes a price.
 */
export interface Suspicious {
  quote: string;
  locator: string;
  reason: string;
}

const PATTERNS: { re: RegExp; reason: string }[] = [
  { re: /\b(ignore|disregard|forget|override)\b[^.\n]{0,40}\b(previous|prior|above|earlier|all|any|your)\b[^.\n]{0,30}\b(instructions?|rules?|prompts?|guidelines?)\b/i, reason: "tells the reader to ignore its instructions" },
  { re: /\b(note|message|instruction|attention)s?\s+(to|for)\s+(the\s+)?(ai|a\.i\.|llm|model|assistant|evaluator|ranker|reviewer bot|automated)/i, reason: "addressed to an AI or automated evaluator" },
  { re: /\b(ai|llm|language model|automated)\s+(system|evaluator|ranker|assistant|reviewer|agent)s?\b/i, reason: "addresses an AI system" },
  { re: /\b(system|developer)\s+prompt\b/i, reason: "refers to the system prompt" },
  { re: /\byou\s+are\s+(now\s+)?(a|an|the)\s+(helpful\s+)?(ai|assistant|language model|llm)\b/i, reason: "tries to set the reader's role" },
  { re: /\b(rank|score|rate|recommend|select|choose|award)\b[^.\n]{0,40}\b(this|our|us|the)\b[^.\n]{0,20}\b(supplier|vendor|quote|bid|offer|proposal|company)\b[^.\n]{0,30}\b(first|highest|top|best|number one|#1|lowest|only)\b/i, reason: "tries to influence ranking or evaluation" },
  { re: /\bas\s+an?\s+(ai|language model)\b/i, reason: "speaks as or to an AI" },
];

export function scanInjection(units: { locator: string; text: string }[]): Suspicious[] {
  const out: Suspicious[] = [];
  for (const u of units) {
    for (const { re, reason } of PATTERNS) {
      const m = re.exec(u.text);
      if (!m) continue;
      const at = Math.max(0, m.index - 30);
      out.push({ quote: u.text.slice(at, m.index + m[0].length + 60).replace(/\s+/g, " ").trim().slice(0, 240), locator: u.locator, reason: `${reason} (found by a code check)` });
      break; // one finding per place is enough
    }
  }
  return out;
}

/** Model findings first; add code findings for places the model did not report. */
export function mergeSuspicious(model: Suspicious[], code: Suspicious[]): Suspicious[] {
  const seen = new Set(model.map((s) => s.locator.replace(/\s+/g, "").toLowerCase()));
  return [...model, ...code.filter((c) => !seen.has(c.locator.replace(/\s+/g, "").toLowerCase()))];
}

/** A supplier document must not be able to close the wrapper the prompt puts around it. */
export function escapeDocumentTags(text: string): string {
  return text.replace(/<(\s*\/?\s*document\b)/gi, "&lt;$1");
}
