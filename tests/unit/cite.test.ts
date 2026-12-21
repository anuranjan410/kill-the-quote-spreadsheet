import { describe, expect, it } from "vitest";
import { resolveCitation } from "@/lib/analyst/cite";

const data = {
  supplierIds: ["ecoboard", "zenith"],
  lineIds: ["L01", "L30"],
  questionIds: ["Q1", "Q3"],
  hasCell: (s: string, l: string) => !(s === "zenith" && l === "L30"),
};

describe("resolveCitation: analyst source chips point at real data or say they don't", () => {
  it("a supplier and line opens that cell's evidence", () => {
    expect(resolveCitation("[S:ecoboard/L30]", data)).toEqual({ kind: "cell", supplierId: "ecoboard", lineId: "L30" });
  });
  it("a supplier and question points at the questionnaire", () => {
    expect(resolveCitation("[S:zenith/Q3]", data)).toEqual({ kind: "question", supplierId: "zenith", questionId: "Q3" });
  });
  it("a supplier on its own is a supplier-level source", () => {
    expect(resolveCitation("[S:zenith]", data)).toEqual({ kind: "supplier", supplierId: "zenith" });
  });
  it("an unknown supplier, line, question or missing cell is marked not found", () => {
    for (const t of ["[S:acme/L01]", "[S:ecoboard/L31]", "[S:ecoboard/Q9]", "[S:zenith/L30]"]) expect(resolveCitation(t, data)?.kind).toBe("not_found");
  });
  it("is not a citation token at all", () => {
    expect(resolveCitation("ecoboard L30", data)).toBeNull();
  });
});
