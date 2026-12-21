import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { Extraction, SourceDocument, WorkspaceState } from "../domain/types";
import { mimeFor } from "../ingest";
import { RFQ } from "../seed/rfq";
import { DEFAULT_POLICY, SUPPLIERS } from "../seed/suppliers";
import { getStore } from "../store";

export type Meta = Omit<WorkspaceState, "rfq" | "suppliers" | "extractions"> & { seededAt: string; version: number };

const META = "workspace:meta";
export const extractionKey = (docId: string) => `extraction:${docId}`;

export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^-|-$/g, "");

export const sha256 = (b: Buffer) => createHash("sha256").update(b).digest("hex");

interface ManifestEntry {
  supplierId: string;
  filename: string;
  mime?: string;
  receivedAt: string;
}

const DATA_DIR = () => path.join(process.cwd(), "data", "supplier_documents");

async function seed(): Promise<Meta> {
  const store = getStore();
  const manifest = JSON.parse(await fs.readFile(path.join(DATA_DIR(), "manifest.json"), "utf8")) as ManifestEntry[];
  const documents: SourceDocument[] = [];
  for (const m of manifest) {
    const bytes = await fs.readFile(path.join(DATA_DIR(), m.supplierId, m.filename));
    const id = `${m.supplierId}--${slug(m.filename)}`;
    const mime = m.mime ?? mimeFor(m.filename);
    await store.putFile(id, bytes, mime);
    documents.push({ id, supplierId: m.supplierId, filename: m.filename, mime, receivedAt: m.receivedAt, sha256: sha256(bytes), size: bytes.length, status: "received" });
  }
  documents.sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
  const meta: Meta = {
    version: 1,
    seededAt: new Date().toISOString(),
    documents,
    overrides: [],
    fx: [],
    policy: DEFAULT_POLICY,
    outbox: [],
    awards: [],
  };
  await store.resetLedger();
  await store.putJSON(META, meta);
  for (const d of documents) {
    await store.appendEvent({ actor: "Inbox (stub)", role: "system", type: "document_received", subject: `doc:${d.id}`, after: { filename: d.filename, sha256: d.sha256, receivedAt: d.receivedAt } });
  }
  return meta;
}

let seeding: Promise<Meta> | null = null;
export async function getMeta(): Promise<Meta> {
  const store = getStore();
  const meta = await store.getJSON<Meta>(META);
  if (meta) return meta;
  if (!seeding) seeding = seed().finally(() => (seeding = null));
  return seeding;
}

export async function updateMeta(fn: (m: Meta) => Meta): Promise<Meta> {
  await getMeta();
  return getStore().update<Meta>(META, (m) => fn(m as Meta));
}

/** Wipe everything and re-seed (keeps the extraction cache so a reset is free). */
export async function resetWorkspace(): Promise<Meta> {
  const store = getStore();
  await store.deletePrefix("extraction:");
  await store.deletePrefix(META);
  return seed();
}

export async function getState(): Promise<WorkspaceState> {
  const meta = await getMeta();
  const store = getStore();
  const extractions: Record<string, Extraction> = {};
  await Promise.all(
    meta.documents.map(async (d) => {
      const x = await store.getJSON<Extraction>(extractionKey(d.id));
      if (x) extractions[d.id] = x;
    }),
  );
  return { rfq: RFQ, suppliers: SUPPLIERS, documents: meta.documents, extractions, overrides: meta.overrides, fx: meta.fx, policy: meta.policy, outbox: meta.outbox, awards: meta.awards };
}
