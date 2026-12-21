import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { Rfq, SupplierMaster } from "../domain/types";
import type { ParsedDocument } from "../ingest/types";
import { systemPrompt, userIntro } from "./prompt";
import { ModelExtraction, type ModelExtractionT } from "./schema";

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
    content.push({ type: "text", text: `<document format="${parsed.format}" filename="${filename}">\n${parsed.text}\n</document>` });
  }
  content.push({ type: "text", text: userIntro(supplier, filename, parsed.format, receivedAt) });

  const started = Date.now();
  // Streaming avoids HTTP timeouts on long outputs; the final message is assembled by the SDK.
  const stream = anthropic().messages.stream({
    model: MODEL(),
    max_tokens: 32000,
    system: [{ type: "text", text: systemPrompt(rfq), cache_control: { type: "ephemeral" } }],
    output_config: { effort: "medium", format: zodOutputFormat(ModelExtraction) },
    messages: [{ role: "user", content }],
  });
  const res = await stream.finalMessage();
  const durationMs = Date.now() - started;
  if (res.stop_reason === "refusal") throw new ExtractionError("The model declined to process this document.");
  if (res.stop_reason === "max_tokens") throw new ExtractionError("Extraction output was cut off (max_tokens).");
  const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  let parsedOut: ModelExtractionT;
  try {
    parsedOut = ModelExtraction.parse(JSON.parse(text));
  } catch {
    throw new ExtractionError("Model output did not match the extraction schema.");
  }
  return {
    raw: parsedOut,
    durationMs,
    usage: { input: res.usage.input_tokens, output: res.usage.output_tokens, cacheRead: res.usage.cache_read_input_tokens ?? 0 },
  };
}
