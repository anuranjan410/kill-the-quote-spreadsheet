import { cpSync, existsSync, mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Points the store at a throwaway copy of .local-store, resets it, and reads every supplier document
 * from the extraction cache. Gives tests and evals a known starting point whatever state the demo is in.
 * Call BEFORE importing anything that touches the store. Set allowModelCalls=false to fail on a cache miss.
 */
export async function freshWorkspace(opts: { allowModelCalls?: boolean } = {}): Promise<string> {
  const seed = path.join(process.cwd(), ".local-store");
  if (!existsSync(seed)) throw new Error("No .local-store: run the extraction once (npx tsx scripts/run-extraction.mts)");
  const dir = mkdtempSync(path.join(os.tmpdir(), "qd-"));
  cpSync(seed, dir, { recursive: true });
  process.env.LOCAL_STORE_DIR = dir;
  delete process.env.DATABASE_URL;
  if (!opts.allowModelCalls) delete process.env.ANTHROPIC_API_KEY;

  const { resetWorkspace, getState } = await import("../../src/lib/workspace/state");
  const { processDocument } = await import("../../src/lib/workspace/process");
  await resetWorkspace();
  // Emails reveal their attachments once read, so repeat until nothing is left unread.
  for (let round = 0; round < 4; round++) {
    const todo = (await getState()).documents.filter((d) => d.status === "received");
    if (!todo.length) break;
    for (const d of todo) await processDocument(d.id);
  }
  const failed = (await getState()).documents.filter((d) => d.status !== "extracted");
  if (failed.length) throw new Error(`Not in the extraction cache: ${failed.map((d) => `${d.filename} (${d.status})`).join(", ")}`);
  return dir;
}
