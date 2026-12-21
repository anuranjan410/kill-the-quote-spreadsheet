// Shared helpers for the dataset generator: seeded PRNG, pricing model, paths.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { RFQ, RFQ_LINES } from "../../src/lib/seed/rfq.js";
import { HISTORICAL_CONTRACTS, SUPPLIERS } from "../../src/lib/seed/suppliers.js";

export { RFQ, RFQ_LINES, HISTORICAL_CONTRACTS, SUPPLIERS };
export type RfqLine = (typeof RFQ_LINES)[number];

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, "..", "..");
export const DOCS_DIR = path.join(ROOT, "data", "supplier_documents");
export const TRUTH_DIR = path.join(ROOT, "data", "golden_truth");

export const FX_USD_INR = 84.6;

export function supplierDir(id: string): string {
  const d = path.join(DOCS_DIR, id);
  mkdirSync(d, { recursive: true });
  return d;
}

export function writeOut(file: string, data: Buffer | string): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, data);
}

/**
 * Make an OOXML (xlsx/docx) zip byte-deterministic: fixed entry timestamps and fixed
 * core.xml created/modified dates. jszip is a dependency of exceljs and docx.
 */
export async function normalizeZip(buf: Buffer, isoDate: string): Promise<Buffer> {
  const JSZip = (await import("jszip")).default;
  const src = await JSZip.loadAsync(buf);
  const out = new JSZip();
  const date = new Date(isoDate);
  for (const name of Object.keys(src.files).sort()) {
    const f = src.files[name];
    if (f.dir) continue;
    let data: Uint8Array | string = await f.async("uint8array");
    if (name === "docProps/core.xml") {
      data = Buffer.from(data).toString("utf8")
        .replace(/(<dcterms:created[^>]*>)[^<]*/, `$1${date.toISOString().replace(/\.\d{3}Z$/, "Z")}`)
        .replace(/(<dcterms:modified[^>]*>)[^<]*/, `$1${date.toISOString().replace(/\.\d{3}Z$/, "Z")}`);
    }
    out.file(name, data, { date, createFolders: false });
  }
  return Buffer.from(await out.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 6 } }));
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PER_KG: Record<number, number> = { 3: 62, 5: 56, 7: 52 };

/** Base INR per RFQ unit, ex-GST. */
export function basePrice(line: RfqLine): number {
  let p = line.weightKgPerUnit * PER_KG[line.ply];
  if (line.id === "L09") p += 3.5;
  if (line.id === "L25") p += 2.8;
  if (["L10", "L11", "L12", "L24"].includes(line.id)) p *= 1.08;
  if (line.id === "L30") p += 12;
  if (["L15", "L16"].includes(line.id)) p *= 1.15;
  return p;
}

export function roundPrice(p: number): number {
  if (p > 20) return Math.round(p * 20) / 20;
  return Math.round(p * 100) / 100;
}
export const r2 = (n: number) => Math.round(n * 100) / 100;
export const r3 = (n: number) => Math.round(n * 1000) / 1000;

export const FACTORS = { northstar: 1.0, primecorr: 0.92, ecoboard: 0.96, metropack: 0.94, zenith: 0.97 } as const;
export type SupplierId = keyof typeof FACTORS;

export const ECOBOARD_MISSING = ["L20", "L21", "L23"];
export const METROPACK_MISSING = ["L22", "L27"];
export const METROPACK_BUNDLE = ["L15", "L16", "L24"];

/** INR per RFQ unit (intended) for each supplier, after forced planted values. */
export type PriceTable = Record<SupplierId, Record<string, number>>;

function priceTable(seed: number): PriceTable {
  const out = {} as PriceTable;
  (Object.keys(FACTORS) as SupplierId[]).forEach((sid, si) => {
    const rnd = mulberry32(seed * 1000 + si * 7919 + 13);
    out[sid] = {};
    for (const line of RFQ_LINES) {
      const noise = -0.06 + rnd() * 0.12;
      out[sid][line.id] = roundPrice(basePrice(line) * FACTORS[sid] * (1 + noise));
    }
  });
  out.northstar.L05 = 43.0; // 4300 per 100 pcs
  out.zenith.L08 = 74.5;
  return out;
}

export function winners(t: PriceTable): Record<string, SupplierId> {
  const w: Record<string, SupplierId> = {};
  for (const line of RFQ_LINES) {
    const cands: [SupplierId, number][] = [
      ["northstar", t.northstar[line.id]],
      ["zenith", t.zenith[line.id]],
    ];
    if (!ECOBOARD_MISSING.includes(line.id) && line.id !== "L30") cands.push(["ecoboard", t.ecoboard[line.id]]);
    cands.sort((a, b) => a[1] - b[1]);
    w[line.id] = cands[0][0];
  }
  return w;
}

/** Pick the first seed whose price table gives the required win spread. Deterministic. */
export function choosePrices(): { seed: number; table: PriceTable } {
  for (let seed = 1; seed < 5000; seed++) {
    const t = priceTable(seed);
    const w = Object.values(winners(t));
    const n = (s: SupplierId) => w.filter((x) => x === s).length;
    if (n("ecoboard") >= 12 && n("ecoboard") <= 16 && n("northstar") >= 5 && n("zenith") >= 6) return { seed, table: t };
  }
  throw new Error("no seed satisfies win constraints");
}

export const inr = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const uomUnit = (l: RfqLine) => l.uom; // pcs | sets | rolls | sheets
export const uomSingular: Record<string, string> = { pcs: "pc", sets: "set", rolls: "roll", sheets: "sheet" };

export function lineById(id: string): RfqLine {
  const l = RFQ_LINES.find((x) => x.id === id);
  if (!l) throw new Error(id);
  return l;
}
