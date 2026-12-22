import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { Rfq, SupplierMaster } from "../domain/types";
import type { ParsedDocument } from "../ingest/types";
import { systemPrompt, userIntro } from "./prompt";
import { fromWire, WireExtraction, type ModelExtractionT } from "./schema";
import { escapeDocumentTags } from "./injection";

export const MODEL = () => process.env.CLAUDE_MODEL || "claude-opus-5-5";

let client: Anthropic | null = null;
export function anthropic() {
  if (!client) client = new Anthropic({ maxRetries: 2, timeout: 280_000 });
  return client;
}

export interface ExtractCallResult {
  raw: ModelExtractionT;
  durationMs: number;
  usage: { input: number; output: number; cacheRead: number };
}

export class ExtractionError extends Error {}

// The extraction schema is too large for constrained decoding (grammar size limit), so the JSON
// schema goes in the prompt and every reply is validated with zod. One repair turn on failure.
const SCHEMA_TEXT = JSON.stringify(z.toJSONSchema(WireExtraction));
const OUTPUT_RULES = `\n\nOUTPUT FORMAT\nReply with one JSON object and nothing else (no prose, no code fences). It must validate against this JSON Schema:\n${SCHEMA_TEXT}`;

/** Pull the JSON object out of a reply, tolerating code fences or stray prose around it. */
export function extractJson(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(t);
  } catch {
    const a = t.indexOf("{");
    const b = t.lastIndexOf("}");
    if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
    throw new Error("No JSON object in reply");
  }
}

export async function callExtraction(args: {
  rfq: Rfq;
  supplier: SupplierMaster;
  filename: string;
  receivedAt: string;
  parsed: ParsedDocument;
  bytes: Buffer;
  mime: string;
}): Promise<ExtractCallResult> {
  const { rfq, supplier, filename, receivedAt, parsed, bytes, mime } = args;
  const content: Anthropic.ContentBlockParam[] = [];
  if (parsed.format === "pdf") {
    content.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: bytes.toString("base64") } });
  } else if (parsed.format === "image") {
    const mt = (mime === "image/png" ? "image/png" : mime === "image/webp" ? "image/webp" : "image/jpeg") as "image/png" | "image/jpeg" | "image/webp";
    content.push({ type: "image", source: { type: "base64", media_type: mt, data: bytes.toString("base64") } });
  } else {
    content.push({ type: "text", text: `<document format="${parsed.format}" filename="${escapeDocumentTags(filename)}">\n${escapeDocumentTags(parsed.text)}\n</document>` });
  }
  content.push({ type: "text", text: userIntro(supplier, filename, parsed.format, receivedAt) });

  const system: Anthropic.TextBlockParam[] = [{ type: "text", text: systemPrompt(rfq) + OUTPUT_RULES, cache_control: { type: "ephemeral" } }];
  const messages: Anthropic.MessageParam[] = [{ role: "user", content }];
  const usage = { input: 0, output: 0, cacheRead: 0 };
  const started = Date.now();

  for (let attempt = 0; attempt < 2; attempt++) {
    // Streaming avoids HTTP timeouts on long outputs; the SDK assembles the final message.
    const res = await anthropic()
      .messages.stream({ model: MODEL(), max_tokens: 32000, system, output_config: { effort: "medium" }, messages })
      .finalMessage();
    usage.input += res.usage.input_tokens;
    usage.output += res.usage.output_tokens;
    usage.cacheRead += res.usage.cache_read_input_tokens ?? 0;
    if (res.stop_reason === "refusal") throw new ExtractionError("The model declined to process this document.");
    if (res.stop_reason === "max_tokens") throw new ExtractionError("Extraction output was cut off (max_tokens).");
    const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    let problem: string;
    try {
      const parsedOut = fromWire(WireExtraction.parse(extractJson(text)));
      return { raw: parsedOut, durationMs: Date.now() - started, usage };
    } catch (e) {
      problem = e instanceof z.ZodError ? z.prettifyError(e).slice(0, 2000) : String((e as Error).message);
    }
    messages.push({ role: "assistant", content: res.content });
    messages.push({ role: "user", content: `That reply did not validate against the schema:\n${problem}\nReply again with the complete corrected JSON object only.` });
  }
  throw new ExtractionError("Model output did not match the extraction schema after one repair attempt.");
}
