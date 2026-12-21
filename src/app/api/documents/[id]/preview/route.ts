import type { Extraction } from "@/lib/domain/types";
import { parseDocument } from "@/lib/ingest";
import { getStore } from "@/lib/store";
import { extractionKey, getMeta } from "@/lib/workspace/state";
import { json } from "@/lib/workspace/view";

/** Parsed, locator-addressable view of a document (for evidence highlighting) plus its extraction. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const meta = await getMeta();
  const doc = meta.documents.find((d) => d.id === id);
  const store = getStore();
  const file = doc ? await store.getFile(id) : null;
  if (!doc || !file) return json({ error: "Not found" }, 404);
  const parsed = await parseDocument(file.bytes, doc.filename, file.mime);
  const extraction = await store.getJSON<Extraction>(extractionKey(id));
  return json({
    document: doc,
    format: parsed.format,
    units: parsed.format === "pdf" ? parsed.units.map((u) => ({ ...u, text: u.text.slice(0, 20000) })) : parsed.units,
    formulaMismatches: parsed.formulaMismatches,
    meta: parsed.meta,
    attachments: parsed.attachments.map((a) => a.filename),
    extraction,
  });
}
