import { extractText, getDocumentProxy } from "unpdf";
import { parseDocx } from "./docx";
import { parseEml } from "./eml";
import { parseXlsx } from "./xlsx";
import type { DocFormat, ParsedDocument } from "./types";

export function detectFormat(filename: string, mime: string): DocFormat {
  const f = filename.toLowerCase();
  if (f.endsWith(".xlsx") || mime.includes("spreadsheetml")) return "xlsx";
  if (f.endsWith(".docx") || mime.includes("wordprocessingml")) return "docx";
  if (f.endsWith(".eml") || mime === "message/rfc822") return "eml";
  if (f.endsWith(".pdf") || mime === "application/pdf") return "pdf";
  if (/\.(jpe?g|png|webp)$/.test(f) || mime.startsWith("image/")) return "image";
  return "text";
}

export function mimeFor(filename: string): string {
  const f = filename.toLowerCase();
  if (f.endsWith(".xlsx")) return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  if (f.endsWith(".docx")) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  if (f.endsWith(".eml")) return "message/rfc822";
  if (f.endsWith(".pdf")) return "application/pdf";
  if (f.endsWith(".png")) return "image/png";
  if (/\.jpe?g$/.test(f)) return "image/jpeg";
  return "text/plain";
}

async function parsePdf(bytes: Buffer): Promise<ParsedDocument> {
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  const { text } = await extractText(pdf, { mergePages: false });
  const pages = Array.isArray(text) ? text : [text];
  const units = pages.map((t, i) => ({ locator: `page ${i + 1}`, text: t }));
  return { format: "pdf", text: "", units, formulaMismatches: [], attachments: [], meta: { pages: String(pages.length) } };
}

export async function parseDocument(bytes: Buffer, filename: string, mime: string): Promise<ParsedDocument> {
  const format = detectFormat(filename, mime);
  switch (format) {
    case "xlsx":
      return parseXlsx(bytes);
    case "docx":
      return parseDocx(bytes);
    case "eml":
      return parseEml(bytes);
    case "pdf":
      return parsePdf(bytes);
    case "image":
      return { format: "image", text: "", units: [], formulaMismatches: [], attachments: [], meta: {} };
    default: {
      const lines = bytes.toString("utf8").split(/\r?\n/);
      const units = lines.map((text, i) => ({ locator: `line ${i + 1}`, text })).filter((u) => u.text.trim());
      return { format: "text", text: units.map((u) => `[${u.locator}] ${u.text}`).join("\n"), units, formulaMismatches: [], attachments: [], meta: {} };
    }
  }
}

export type { ParsedDocument, LocatorUnit, FormulaMismatch, Attachment } from "./types";
