import type { Extraction } from "../domain/types";

export interface DocChecks {
  /** Prices the AI read. */
  read: number;
  /** Of those, found by code at (or next to) the place the AI cited. */
  checked: number;
  /** Photo readings, PDF text that would not confirm, text found only elsewhere or not at all. */
  needYou: number;
  /** Lines the AI listed without a price. */
  missing: number;
}

export function docChecks(x: Pick<Extraction, "lines">): DocChecks {
  const priced = x.lines.filter((l) => l.price !== null);
  const checked = priced.filter((l) => l.evidence.status === "matched" || l.evidence.status === "relocated").length;
  return { read: priced.length, checked, needYou: priced.length - checked, missing: x.lines.length - priced.length };
}

export function docChecksLine(c: DocChecks): string {
  return [`${c.read} values read`, `${c.checked} checked by code`, c.needYou ? `${c.needYou} need you` : "", c.missing ? `${c.missing} missing` : ""].filter(Boolean).join(" · ");
}
