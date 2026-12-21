import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { evaluateFormula } from "../../src/lib/ingest/formula";
import { parseEml } from "../../src/lib/ingest/eml";
import { parseXlsx } from "../../src/lib/ingest/xlsx";

describe("formula evaluator", () => {
  const cells: Record<string, number> = { E7: 4300, B2: 3, C2: 4 };
  const look = (r: string) => cells[r] ?? null;
  it("evaluates arithmetic with refs", () => {
    expect(evaluateFormula("=E7/100", look)).toBe(43);
    expect(evaluateFormula("=($B$2+C2)*2-1", look)).toBe(13);
  });
  it("returns null for unsupported functions or missing refs", () => {
    expect(evaluateFormula("=SUM(B2:C2)", look)).toBeNull();
    expect(evaluateFormula("=Z99*2", look)).toBeNull();
    expect(evaluateFormula("=E7/0", look)).toBeNull();
  });
});

describe("parseXlsx", () => {
  it("detects a stale cached formula result", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Quotation");
    ws.getCell("E7").value = 4300;
    ws.getCell("G7").value = { formula: "E7/100", result: 4.3 };
    ws.getCell("E8").value = 1200;
    ws.getCell("G8").value = { formula: "E8/100", result: 12 };
    const buf = Buffer.from(await wb.xlsx.writeBuffer());
    const parsed = parseXlsx(buf);
    expect(parsed.formulaMismatches).toHaveLength(1);
    expect(parsed.formulaMismatches[0]).toMatchObject({ locator: "Quotation!G7", row: 7, cached: 4.3, computed: 43 });
    expect(parsed.text).toContain("Row 7:");
  });
});

describe("parseEml", () => {
  it("numbers body lines and splits attachments", async () => {
    const raw = [
      "From: Sanjay <s@z.example>",
      "To: buyer@k.example",
      "Subject: Rev 1",
      "MIME-Version: 1.0",
      'Content-Type: multipart/mixed; boundary="b1"',
      "",
      "--b1",
      "Content-Type: text/plain; charset=utf-8",
      "",
      "Hello",
      "Rates attached.",
      "--b1",
      'Content-Type: text/plain; name="a.txt"',
      'Content-Disposition: attachment; filename="a.txt"',
      "Content-Transfer-Encoding: base64",
      "",
      Buffer.from("hi there").toString("base64"),
      "--b1--",
      "",
    ].join("\r\n");
    const parsed = await parseEml(Buffer.from(raw));
    expect(parsed.text).toContain("[line 2] Rates attached.");
    expect(parsed.attachments).toHaveLength(1);
    expect(parsed.attachments[0].bytes.toString()).toBe("hi there");
  });
});
