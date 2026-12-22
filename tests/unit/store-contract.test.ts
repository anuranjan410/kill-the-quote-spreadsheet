import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { FileStore } from "../../src/lib/store/file";
import { PostgresStore } from "../../src/lib/store/postgres";
import type { Store } from "../../src/lib/store/types";
import { verifyChain } from "../../src/lib/ledger/hash";

// The same contract for every store. Postgres runs only when TEST_DATABASE_URL points at a THROWAWAY database
// (tables kv, files, ledger are wiped), e.g. a Neon branch made for testing.
const dir = mkdtempSync(path.join(os.tmpdir(), "qd-store-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const stores: [string, () => Store][] = [["FileStore", () => new FileStore(dir)]];
if (process.env.TEST_DATABASE_URL) stores.push(["PostgresStore", () => new PostgresStore(process.env.TEST_DATABASE_URL!)]);

describe.each(stores)("%s contract", (_name, make) => {
  const s = make();
  const ns = `contract-${Date.now()}:`;

  it("round-trips JSON and returns null for missing keys", async () => {
    expect(await s.getJSON(`${ns}missing`)).toBeNull();
    await s.putJSON(`${ns}a`, { n: 1, text: "₹ unicode ok", nested: { list: [1, 2] } });
    expect(await s.getJSON(`${ns}a`)).toEqual({ n: 1, text: "₹ unicode ok", nested: { list: [1, 2] } });
  });

  it("update is atomic under concurrent writers (no lost increments)", async () => {
    await s.putJSON(`${ns}counter`, { n: 0 });
    await Promise.all(Array.from({ length: 20 }, () => s.update<{ n: number }>(`${ns}counter`, (c) => ({ n: (c?.n ?? 0) + 1 }))));
    expect(await s.getJSON(`${ns}counter`)).toEqual({ n: 20 });
  });

  it("update creates a missing key", async () => {
    const v = await s.update<{ n: number }>(`${ns}fresh`, (c) => ({ n: (c?.n ?? 0) + 5 }));
    expect(v).toEqual({ n: 5 });
  });

  it("lists and deletes by prefix only", async () => {
    await s.putJSON(`${ns}p:1`, 1);
    await s.putJSON(`${ns}p:2`, 2);
    await s.putJSON(`${ns}q:1`, 3);
    expect((await s.listKeys(`${ns}p:`)).sort()).toEqual([`${ns}p:1`, `${ns}p:2`]);
    await s.deletePrefix(`${ns}p:`);
    expect(await s.listKeys(`${ns}p:`)).toEqual([]);
    expect(await s.getJSON(`${ns}q:1`)).toBe(3);
  });

  it("stores binary files byte for byte", async () => {
    const bytes = Buffer.from([0, 255, 1, 254, 10, 13]);
    await s.putFile(`${ns}f`, bytes, "application/octet-stream");
    const got = await s.getFile(`${ns}f`);
    expect(got?.mime).toBe("application/octet-stream");
    expect(Buffer.compare(got!.bytes, bytes)).toBe(0);
    expect(await s.getFile(`${ns}nope`)).toBeNull();
  });

  it("a ledger reset archives the old events instead of deleting them", async () => {
    await s.resetLedger();
    const tag = `keep-${Date.now()}`;
    await s.appendEvent({ actor: "t", role: "system", type: "test", subject: `${tag}-1` });
    await s.appendEvent({ actor: "t", role: "system", type: "test", subject: `${tag}-2` });
    await s.resetLedger();
    expect(await s.listEvents()).toEqual([]);
    const archived = (await s.listArchivedEvents()).filter((e) => e.subject.startsWith(tag));
    expect(archived.map((e) => e.subject)).toEqual([`${tag}-1`, `${tag}-2`]);
    expect(verifyChain(archived)).toBeNull();
  });

  it("keeps an intact hash chain, also with concurrent appends", async () => {
    await s.resetLedger();
    await Promise.all(Array.from({ length: 10 }, (_, i) => s.appendEvent({ actor: "t", role: "system", type: "test", subject: `e${i}` })));
    const events = await s.listEvents();
    expect(events).toHaveLength(10);
    expect(events.map((e) => e.seq)).toEqual(events.map((_, i) => events[0].seq + i));
    expect(verifyChain(events)).toBeNull();
  });
});
