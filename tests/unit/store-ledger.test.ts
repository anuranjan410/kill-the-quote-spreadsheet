import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { verifyChain } from "../../src/lib/ledger/hash";
import { FileStore } from "../../src/lib/store/file";

const fresh = () => new FileStore(mkdtempSync(path.join(tmpdir(), "kqs-")));

describe("FileStore", () => {
  it("round-trips JSON and files", async () => {
    const s = fresh();
    await s.putJSON("a:1", { x: 1 });
    expect(await s.getJSON("a:1")).toEqual({ x: 1 });
    expect(await s.listKeys("a:")).toEqual(["a:1"]);
    await s.putFile("f1", Buffer.from("hello"), "text/plain");
    expect((await s.getFile("f1"))?.bytes.toString()).toBe("hello");
  });

  it("serialises concurrent updates without losing writes", async () => {
    const s = fresh();
    await Promise.all(Array.from({ length: 20 }, () => s.update<number>("n", (c) => (c ?? 0) + 1)));
    expect(await s.getJSON("n")).toBe(20);
  });
});

describe("ledger hash chain", () => {
  it("is intact after appends and detects tampering", async () => {
    const s = fresh();
    await s.appendEvent({ actor: "Priya", role: "buyer", type: "value_corrected", subject: "northstar/L05", before: 4.3, after: 43, reason: "formula" });
    await s.appendEvent({ actor: "Amit", role: "approver", type: "award_approved", subject: "award:1" });
    const events = await s.listEvents();
    expect(events.map((e) => e.seq)).toEqual([1, 2]);
    expect(verifyChain(events)).toBeNull();
    const tampered = events.map((e) => ({ ...e }));
    tampered[0].after = 4.3;
    expect(verifyChain(tampered)).toBe(1);
  });
});
