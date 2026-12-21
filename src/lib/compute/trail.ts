import type { Cell } from "./index";

export type ChipKind = "checked" | "needs_check" | "missing" | "blocked";
export type StepResult = "pass" | "warn" | "fail" | "info";
export interface TrailStep {
  who: "AI" | "Code" | "You";
  title: string;
  text: string;
  result: StepResult;
}
export interface ValueTrail {
  chip: { kind: ChipKind; label: string; next: string | null };
  steps: TrailStep[];
}

const LOCATED: Record<string, { result: StepResult; text: (loc: string) => string }> = {
  matched: { result: "pass", text: (l) => `Found the quoted text and the number at ${l}, where the AI said.` },
  relocated: { result: "pass", text: (l) => `Found the quoted text and the number at ${l}, next to where the AI said.` },
  elsewhere: { result: "warn", text: (l) => `Found the text only at ${l}, away from where the AI said. It may belong to another line.` },
  not_found: { result: "fail", text: () => "Could not find the quoted text with this number in the document." },
  image_read: { result: "warn", text: () => "Cannot check a photo: there is no text to compare against. This is the AI's reading only." },
  pdf_unverified: { result: "warn", text: () => "The PDF's text could not confirm the quote." },
};

/** The status chip and "how this number was made" steps for one cell. Pure: no model calls, no I/O. */
export function valueTrail(cell: Cell): ValueTrail {
  const steps: TrailStep[] = [];
  const ev = cell.evidence;

  if (cell.raw && ev) {
    const where = ev.status === "image_read" ? `a photo (${cell.sourceFile ?? "image"})` : `${cell.sourceFile ?? "the document"}, ${ev.locator}`;
    steps.push({ who: "AI", title: "Read", text: `Read ${cell.raw.currency ?? ""} ${cell.raw.price ?? "no price"} ${cell.raw.basis} from ${where}. Its quote: “${ev.quote}”.`.replace(/\s+/g, " "), result: "info" });
    const l = LOCATED[ev.status] ?? { result: "warn" as const, text: () => ev.status };
    steps.push({ who: "Code", title: "Located in the source", text: l.text(ev.locator), result: l.result });
  } else {
    steps.push({ who: "AI", title: "Read", text: "No price for this line was found in the supplier's documents.", result: "info" });
  }

  if (cell.formulaCheck) {
    steps.push({ who: "Code", title: "Re-ran the spreadsheet formula", text: `=${cell.formulaCheck.formula.replace(/^=/, "")} gives ${cell.formulaCheck.computed}, but the file shows ${cell.formulaCheck.cached}.`, result: "fail" });
  }

  if (cell.raw) {
    steps.push({ who: "Code", title: "Converted", text: cell.formula || "Could not convert to a comparable price.", result: cell.inrPerUnit !== null ? "info" : "warn" });
  }

  const problems = [...cell.reasons, ...cell.caveats];
  steps.push({
    who: "Code",
    title: "Checked the rules",
    text: problems.length ? problems.join(" · ") : "No rule raised a problem (currency, unit, quantity, minimum order, price range).",
    result: cell.reasons.length ? "fail" : cell.caveats.length ? "warn" : "pass",
  });

  steps.push({ who: "You", title: "Decision", text: cell.buyerDecision ?? "No one has confirmed or changed this value.", result: cell.buyerDecision ? "pass" : "info" });

  return { chip: chipFor(cell), steps };
}

function chipFor(cell: Cell): ValueTrail["chip"] {
  if (!cell.raw || cell.raw.price === null || cell.status === "NOT_STATED") return { kind: "missing", label: "Missing", next: cell.reasons[0] ?? "Not quoted. Ask the supplier, or leave the line out." };
  if (cell.comparability === "BLOCKED") return { kind: "blocked", label: "Blocked", next: cell.reasons[0] ?? null };
  const located = cell.evidence && (cell.evidence.status === "matched" || cell.evidence.status === "relocated");
  if (cell.status === "VERIFIED" && cell.comparability === "COMPARABLE" && (located || cell.buyerDecision)) return { kind: "checked", label: "Checked", next: null };
  return { kind: "needs_check", label: "Needs check", next: cell.caveats[0] ?? cell.reasons[0] ?? "Check the value against the source." };
}
