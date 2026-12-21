/**
 * Copies the extraction cache (xcache:* — real Claude results, the ones scored in tests/extraction/RESULTS.md)
 * from the local file store into the Postgres store at DATABASE_URL. After this, "Process all" on the live site
 * reads every document from the cache: identical results to the eval, no API cost, a few seconds instead of minutes.
 * Nothing else is copied; the live workspace seeds itself on first use.
 *
 * Usage: DATABASE_URL=postgres://... npx tsx scripts/seed-live-cache.mts
 */
import path from "node:path";
import { FileStore } from "../src/lib/store/file";
import { PostgresStore } from "../src/lib/store/postgres";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Set DATABASE_URL to the live Postgres (Neon) connection string");

const local = new FileStore(path.join(process.cwd(), ".local-store"));
const live = new PostgresStore(url);
const keys = (await local.listKeys("xcache:")).sort();
if (!keys.length) throw new Error("No cached extractions in .local-store; run the extraction locally first");

for (const k of keys) {
  const v = await local.getJSON(k);
  await live.putJSON(k, v);
  console.log("copied", k.slice(0, 60));
}
const check = await live.listKeys("xcache:");
console.log(`\n${check.length} cached extractions now in the live store (expected ${keys.length}).`);
process.exit(check.length >= keys.length ? 0 : 1);
