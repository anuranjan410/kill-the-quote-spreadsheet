/**
 * Plain business wording for every status a user sees. The machine codes (PASS, BLOCKED, not_found ...)
 * stay in the data, the API and the ledger; screens show these labels and keep the code in a tooltip.
 * Every label has an icon so meaning never depends on colour alone (WCAG 1.4.1).
 */
export interface Label { text: string; icon: string; help: string }

export const QUALIFICATION: Record<string, Label> = {
  PASS: { text: "Meets the requirements", icon: "✓", help: "Every mandatory question is answered and passes." },
  FAIL: { text: "Does not meet a requirement", icon: "✕", help: "At least one mandatory answer fails policy (for example an expired certificate)." },
  NEEDS_REVIEW: { text: "Needs your check", icon: "!", help: "An answer could not be confirmed by code. A person should look." },
  NOT_STATED: { text: "Supplier has not said", icon: "–", help: "The supplier did not answer a mandatory question." },
};

export const COMPARABILITY: Record<string, Label> = {
  COMPARABLE: { text: "Comparable", icon: "✓", help: "Price converted to the RFQ unit and currency with evidence." },
  PARTIALLY_COMPARABLE: { text: "Comparable with a caveat", icon: "!", help: "Usable, but something needs a buyer's eye (for example a photo read)." },
  BLOCKED: { text: "Cannot compare yet", icon: "✕", help: "Held out of totals until the reason shown is resolved. Never counted as zero." },
};

export const SEVERITY: Record<string, Label> = {
  blocking: { text: "Blocks the totals", icon: "✕", help: "The affected lines are excluded from totals until this is resolved." },
  review: { text: "Check this", icon: "!", help: "Usable, but a person should confirm it." },
  info: { text: "For information", icon: "i", help: "Nothing to do unless you want to." },
};

export const DOCUMENT: Record<string, Label> = {
  received: { text: "Received, not read", icon: "○", help: "In the inbox. Press Process all." },
  queued: { text: "Waiting to be read", icon: "…", help: "Queued for reading." },
  processing: { text: "Reading now", icon: "…", help: "Claude is reading this file." },
  extracted: { text: "Read", icon: "✓", help: "Values were extracted and checked against the file." },
  failed: { text: "Could not be read", icon: "✕", help: "Try again with the retry button." },
};

export const EVIDENCE: Record<string, Label> = {
  matched: { text: "Found exactly where stated", icon: "✓", help: "Code found the quoted text at the cited place." },
  relocated: { text: "Found nearby", icon: "✓", help: "Code found the quoted text close to the cited place." },
  elsewhere: { text: "Found, but elsewhere in the file", icon: "!", help: "Code found the text, but not where the AI said. Confirm it." },
  not_found: { text: "Could not be found in the file", icon: "✕", help: "The quoted text is not in the document. Do not rely on this value." },
  image_read: { text: "Read from a photo (cannot be checked by code)", icon: "!", help: "Only a person can confirm photo values." },
  pdf_unverified: { text: "From a PDF (not fully checked)", icon: "!", help: "The PDF text could not be matched exactly. Confirm it." },
};

/** Explains a value that is missing, so a blank is never read as zero or free. */
export const MISSING = {
  NOT_STATED: "Supplier has not provided this",
  NOT_QUOTED: "Not quoted. This is not the same as free",
  UNREADABLE: "Could not be read from the document",
} as const;

export function label(map: Record<string, Label>, code: string): Label {
  return map[code] ?? { text: code.replace(/_/g, " ").toLowerCase(), icon: "", help: "" };
}
