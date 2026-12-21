import { simpleParser } from "mailparser";
import type { ParsedDocument } from "./types";

export async function parseEml(bytes: Buffer): Promise<ParsedDocument> {
  const mail = await simpleParser(bytes);
  const from = mail.from?.text ?? "";
  const to = Array.isArray(mail.to) ? mail.to.map((t) => t.text).join(", ") : (mail.to?.text ?? "");
  const date = mail.date?.toISOString() ?? "";
  const subject = mail.subject ?? "";
  const body = (mail.text ?? "").replace(/\r\n/g, "\n");
  const lines = body.split("\n");
  const units = lines.map((text, i) => ({ locator: `line ${i + 1}`, text })).filter((u) => u.text.trim() !== "");
  const attachments = (mail.attachments ?? []).map((a) => ({
    filename: a.filename ?? "attachment",
    mime: a.contentType,
    bytes: Buffer.from(a.content),
  }));
  const header = [`From: ${from}`, `To: ${to}`, `Date: ${date}`, `Subject: ${subject}`, attachments.length ? `Attachments: ${attachments.map((a) => a.filename).join(", ")}` : null]
    .filter(Boolean)
    .join("\n");
  return {
    format: "eml",
    text: `${header}\n---\n${units.map((u) => `[${u.locator}] ${u.text}`).join("\n")}`,
    units: [{ locator: "header", text: header }, ...units],
    formulaMismatches: [],
    attachments,
    meta: { from, to, date, subject },
  };
}
