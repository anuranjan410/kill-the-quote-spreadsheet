import { describe, expect, it } from "vitest";
import { buildExtraction, verifyQuote } from "@/lib/extract/verify";
import type { ParsedDocument } from "@/lib/ingest/types";

const sheet: ParsedDocument = {
  format: "xlsx",
  text: "",
  units: [
    { locator: "Quote!B9", text: "5-ply RSC 300x200x150" },
    { locator: "Quote!E9", text: "41.2" },
    { locator: "Quote!F9", text: "1,000" },
  ],
  formulaMismatches: [],
  attachments: [],
  meta: {},
};

describe("verifyQuote: the number must come from the source, not the model's quote", () => {
  it("rejects a fabricated price wrapped around real cell text (exact locator)", () => {
    expect(verifyQuote(sheet, "Quote!B9", "5-ply RSC 300x200x150 @ 12.00", 12).status).toBe("not_found");
  });

  it("rejects a fabricated price when the locator is wrong", () => {
    expect(verifyQuote(sheet, "Quote!Z1", "5-ply RSC 300x200x150 @ 12.00", 12).status).toBe("not_found");
  });

  it("still matches a real price quoted at its own cell", () => {
    expect(verifyQuote(sheet, "Quote!E9", "41.20", 41.2).status).toBe("matched");
  });

  it("relocates a real price when the model cited the description cell of the same row", () => {
    const v = verifyQuote(sheet, "Quote!B9", "5-ply RSC 300x200x150 41.2", 41.2);
    expect(v.status).toBe("relocated");
    expect(v.locator).toBe("Quote!E9");
  });

  it("matches text-only evidence (no number required)", () => {
    expect(verifyQuote(sheet, "Quote!B9", "5-ply RSC 300x200x150", null).status).toBe("matched");
  });
});

describe("verifyQuote: a value found far from where the AI said is weaker evidence", () => {
  const email: ParsedDocument = {
    format: "eml",
    text: "",
    units: [
      { locator: "line 1", text: "Dear Priya," },
      { locator: "line 2", text: "3-ply at 38 per kg" },
      { locator: "line 3", text: "5-ply at 42 per kg" },
      { locator: "line 4", text: "Freight extra." },
      { locator: "line 5", text: "Thanks" },
      { locator: "line 6", text: "Regards" },
      { locator: "line 7", text: "Sanjay" },
      { locator: "line 8", text: "Ref 12 / office 42 Shirwal" },
    ],
    formulaMismatches: [],
    attachments: [],
    meta: {},
  };
  it("a neighbouring line still counts (relocated)", () => {
    expect(verifyQuote(email, "line 2", "5-ply at 42 per kg", 42).status).toBe("relocated");
  });
  it("a match only far away in the document is 'elsewhere', not confirmed", () => {
    const v = verifyQuote(email, "line 1", "office 42", 42);
    expect(v.status).toBe("elsewhere");
    expect(v.locator).toBe("line 8");
  });
  it("a photo is never reported as checked, whatever the AI quoted", () => {
    expect(verifyQuote({ ...email, format: "image" }, "line 3", "5-ply at 42 per kg", 42).status).toBe("image_read");
  });
  it("a locator that does not exist at all falls back to 'elsewhere' when the text is found", () => {
    expect(verifyQuote(email, "line 99", "5-ply at 42 per kg", 42).status).toBe("elsewhere");
  });
});

describe("buildExtraction: numbers beyond the price are checked too", () => {
  const xlsx: ParsedDocument = {
    format: "xlsx",
    text: "",
    units: [
      { locator: "Quote!B9", text: "5-ply RSC" },
      { locator: "Quote!E9", text: "41.2" },
      { locator: "Quote!G9", text: "MOQ 1000" },
      { locator: "Terms!A2", text: "2% discount if paid in 15 days" },
    ],
    formulaMismatches: [],
    attachments: [],
    meta: {},
  };
  const raw = (moq: number, pct: number) =>
    ({
      summary: "s",
      documentKind: "quote",
      revision: { revisionLabel: null, supersedes: null, supersededLines: [], statement: null, locator: null, quote: null, corrections: [] },
      lines: [{ rfqLineId: "L01", vendorRef: null, vendorDescription: "5-ply RSC", price: 41.2, currency: "INR", basisPer: 1, basisUnit: "pcs", bundleSize: null, priceSource: "explicit", moq, isAlternative: false, alternativeNote: null, confidence: "high", notes: null, locator: "Quote!E9", quote: "41.2" }],
      terms: { freight: "included", freightNote: null, freightLocator: null, freightQuote: null, discounts: [{ pct, condition: "paid in 15 days", locator: "Terms!A2", quote: "discount if paid in 15 days" }], paymentTermsDays: null, validityDays: null, leadTimeDays: null, gstNote: null, currencyNote: null },
      answers: [],
      certificates: [],
      suspicious: [],
      notQuoted: [],
    }) as unknown as Parameters<typeof buildExtraction>[0];
  const input = { docId: "d", supplierId: "s", model: "m", durationMs: 1, validLineIds: new Set(["L01"]) };
  it("an MOQ that is in the quoted row is fine; one that is not gets flagged", () => {
    expect(buildExtraction(raw(1000, 2), xlsx, input).lines[0].flags).not.toContain("moq_not_in_source");
    expect(buildExtraction(raw(5000, 2), xlsx, input).lines[0].flags).toContain("moq_not_in_source");
  });
  it("a discount % must appear in its cited text", () => {
    expect(buildExtraction(raw(1000, 2), xlsx, input).terms!.discounts[0].evidence.status).toBe("matched");
    expect(buildExtraction(raw(1000, 5), xlsx, input).terms!.discounts[0].evidence.status).toBe("not_found");
  });
});
