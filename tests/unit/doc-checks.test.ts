import { describe, expect, it } from "vitest";
import { docChecks, docChecksLine } from "@/lib/extract/summary";
import type { Extraction } from "@/lib/domain/types";

const line = (price: number | null, status: string) => ({ price, evidence: { status } }) as unknown as Extraction["lines"][number];

describe("docChecks: one line per document on what code could check", () => {
  it("counts values read, checked by code, needing a person, and missing", () => {
    const x = { lines: [line(41.2, "matched"), line(39, "relocated"), line(12, "image_read"), line(42, "elsewhere"), line(null, "not_found")] } as Extraction;
    const c = docChecks(x);
    expect(c).toEqual({ read: 4, checked: 2, needYou: 2, missing: 1 });
    expect(docChecksLine(c)).toBe("4 values read · 2 checked by code · 2 need you · 1 missing");
  });
  it("leaves out zero parts", () => {
    expect(docChecksLine({ read: 3, checked: 3, needYou: 0, missing: 0 })).toBe("3 values read · 3 checked by code");
  });
});
