import { describe, expect, it } from "vitest";
import { verifyQuote } from "@/lib/extract/verify";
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
