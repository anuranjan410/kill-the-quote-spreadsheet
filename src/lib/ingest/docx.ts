import mammoth from "mammoth";
import type { ParsedDocument } from "./types";

export async function parseDocx(bytes: Buffer): Promise<ParsedDocument> {
  const { value } = await mammoth.extractRawText({ buffer: bytes });
  const paras = value
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const units = paras.map((text, i) => ({ locator: `P${i + 1}`, text }));
  return {
    format: "docx",
    text: units.map((u) => `[${u.locator}] ${u.text}`).join("\n"),
    units,
    formulaMismatches: [],
    attachments: [],
    meta: { paragraphs: String(units.length) },
  };
}
