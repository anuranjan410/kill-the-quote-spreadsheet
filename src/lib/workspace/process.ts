import type { Extraction, SourceDocument } from "../domain/types";
import { callExtraction, ExtractionError, MODEL } from "../extract/claude";
import { PROMPT_VERSION } from "../extract/prompt";
import { buildExtraction } from "../extract/verify";
import { mimeFor, parseDocument } from "../ingest";
import { RFQ } from "../seed/rfq";
import { SUPPLIERS } from "../seed/suppliers";
import { getStore } from "../store";
import type { ModelExtractionT } from "../extract/schema";
import { extractionKey, getMeta, sha256, slug, updateMeta } from "./state";

const cacheKey = (hash: string) => `xcache:${PROMPT_VERSION}:${MODEL()}:${hash}`;
const STALE_JOB_MS = 6 * 60 * 1000;

function setDoc(docId: string, patch: Partial<SourceDocument>) {
  return updateMeta((m) => ({ ...m, documents: m.documents.map((d) => (d.id === docId ? { ...d, ...patch } : d)) }));
}

/** Marks a document queued unless it is already being processed by a live job. Returns false if skipped. */
export async function claimDocument(docId: string, force = false): Promise<boolean> {
  let claimed = false;
  await updateMeta((m) => ({
    ...m,
    documents: m.documents.map((d) => {
      if (d.id !== docId) return d;
      const live = (d.status === "processing" || d.status === "queued") && d.jobStartedAt && Date.now() - Date.parse(d.jobStartedAt) < STALE_JOB_MS;
      if (live || (!force && d.status === "extracted")) return d;
      claimed = true;
      return { ...d, status: "queued", error: undefined, jobStartedAt: new Date().toISOString() };
    }),
  }));
  return claimed;
}

/** Parse + extract + verify one document. Email attachments become child documents and are processed too. */
export async function processDocument(docId: string, opts: { useCache?: boolean } = {}): Promise<void> {
  const store = getStore();
  const meta = await getMeta();
  const doc = meta.documents.find((d) => d.id === docId);
  if (!doc) throw new Error(`Unknown document ${docId}`);
  const supplier = SUPPLIERS.find((s) => s.id === doc.supplierId)!;
  await setDoc(docId, { status: "processing" });
  try {
    const file = await store.getFile(docId);
    if (!file) throw new ExtractionError("Original file missing from storage.");
    const parsed = await parseDocument(file.bytes, doc.filename, file.mime);

    // Register email attachments as their own documents (preserved originals, own extraction).
    const children: string[] = [];
    for (const att of parsed.attachments) {
      const id = `${docId}~${slug(att.filename)}`;
      children.push(id);
      if (!meta.documents.some((d) => d.id === id)) {
        const mime = att.mime && att.mime !== "application/octet-stream" ? att.mime : mimeFor(att.filename);
        await store.putFile(id, att.bytes, mime);
        await updateMeta((m) =>
          m.documents.some((d) => d.id === id)
            ? m
            : { ...m, documents: [...m.documents, { id, supplierId: doc.supplierId, filename: att.filename, mime, receivedAt: doc.receivedAt, sha256: sha256(att.bytes), size: att.bytes.length, parentId: docId, status: "received" }] },
        );
        await store.appendEvent({ actor: "Inbox (stub)", role: "system", type: "attachment_registered", subject: `doc:${id}`, after: { filename: att.filename, parent: docId } });
      }
    }

    let raw: ModelExtractionT;
    let durationMs = 0;
    let usage: Extraction["usage"];
    const cached = opts.useCache !== false ? await store.getJSON<{ raw: ModelExtractionT; durationMs: number; usage: Extraction["usage"] }>(cacheKey(doc.sha256)) : null;
    if (cached) {
      ({ raw, durationMs, usage } = cached);
    } else {
      const res = await callExtraction({ rfq: RFQ, supplier, filename: doc.filename, receivedAt: doc.receivedAt, parsed, bytes: file.bytes, mime: file.mime });
      ({ raw, durationMs, usage } = res);
      await store.putJSON(cacheKey(doc.sha256), { raw, durationMs, usage });
    }
    const extraction = buildExtraction(raw, parsed, { docId, supplierId: doc.supplierId, model: MODEL(), durationMs, usage, validLineIds: new Set(RFQ.lines.map((l) => l.id)) });
    await store.putJSON(extractionKey(docId), extraction);
    await setDoc(docId, { status: "extracted", error: undefined });
    await store.appendEvent({
      actor: `AI extraction (${MODEL()})`,
      role: "system",
      type: "extraction_completed",
      subject: `doc:${docId}`,
      after: {
        lines: extraction.lines.length,
        evidenceMatched: extraction.lines.filter((l) => l.evidence.status === "matched" || l.evidence.status === "relocated").length,
        suspicious: extraction.suspicious.length,
        fromCache: !!cached,
      },
    });
    // Children (attachments) are left in "received" state; the client triggers them as separate jobs
    // so each document gets its own function invocation and time budget.
    void children;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await setDoc(docId, { status: "failed", error: message });
    await store.appendEvent({ actor: "AI extraction", role: "system", type: "extraction_failed", subject: `doc:${docId}`, reason: message });
  }
}
